<?php 
/**
 * Licensed to The Apereo Foundation under one or more contributor license
 * agreements. See the NOTICE file distributed with this work for
 * additional information regarding copyright ownership.

 * The Apereo Foundation licenses this file to you under the Apache License,
 * Version 2.0 (the "License"); you may not use this file except in
 * compliance with the License. You may obtain a copy of the License at:
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 * 
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.

 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
 
/**
 * 
 * Remove a person's or group's access to a folder. If this was their last way
 * to access it, move any projects they own there back to their own workspace.
 *
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

require_once("../../../config.php");
require_once __DIR__ . '/../user_library.php';
require_once __DIR__ . '/../folder_status.php';

$id = sharing_positive_id(isset($_POST['id']) ? $_POST['id'] : null);
$folder_id = sharing_positive_id(isset($_POST['folder_id']) ? $_POST['folder_id'] : null);
// Form requests send "true" and "false" strings; JSON requests may send booleans.
$group_value = array_key_exists('group', $_POST) ? $_POST['group'] : 'false';
$self_value = array_key_exists('user_deleting_self', $_POST) ? $_POST['user_deleting_self'] : 'false';
$flags = array(true, 'true', 1, '1', false, 'false', 0, '0');
if ($folder_id === null || $id === null || !in_array($group_value, $flags, true) || !in_array($self_value, $flags, true)) {
    http_response_code(400);
    exit;
}
$group = in_array($group_value, array(true, 'true', 1, '1'), true);
$self = in_array($self_value, array(true, 'true', 1, '1'), true);
$prefix = $xerte_toolkits_site->database_table_prefix;
try {
    // Work out the moves first and remove access last. A failed move must leave
    // the share in place, including on older tables that cannot roll back changes.
    sharing_transaction('folder', $folder_id, function ($db, $folder, $can_rollback) use ($folder_id, $id, $group, $self, $prefix) {
        // A person may leave their own share; removing anyone else needs management
        // rights. The permission check also protects the folder owner's entry.
        if (!can_remove_folder_share($folder_id, $id, $group, $self)) {
            throw new InvalidArgumentException('No access', 403);
        }
        $table = $prefix . ($group ? 'folder_group_rights' : 'folderrights');
        $column = $group ? 'group_id' : 'login_id';
        // Find everyone who still has access, either directly or through a group.
        // Compare numeric IDs as numbers because PDO may return them as strings.
        $shared_groups = array_map('intval', sharing_query($db, "select group_id from {$prefix}folder_group_rights where folder_id=?", array($folder_id))->fetchAll(PDO::FETCH_COLUMN));
        $shared_users = array_map('intval', sharing_query($db, "select login_id from {$prefix}folderrights where folder_id=?", array($folder_id))->fetchAll(PDO::FETCH_COLUMN));
        // The share is still present while planning; exclude the entry being removed.
        if ($group) $shared_groups = array_diff($shared_groups, array($id));
        else $shared_users = array_diff($shared_users, array($id));
        $remaining_users = array();
        foreach ($shared_groups as $group_id) {
            $members = sharing_query($db, "select login_id from {$prefix}user_group_members where group_id=?", array($group_id))->fetchAll(PDO::FETCH_COLUMN);
            $remaining_users = array_merge($remaining_users, array_map('intval', $members));
        }

        // A group removal can affect several people; an individual removal affects one.
        $removed_users = $group
            ? array_map('intval', sharing_query($db, "select login_id from {$prefix}user_group_members where group_id=?", array($id))->fetchAll(PDO::FETCH_COLUMN))
            : array($id);

        // Check the shared folder itself and its descendants. Remember visited
        // folders so a repeated folder entry cannot send us round the same path again.
        $folders = array($folder_id);
        $seen = array($folder_id => true);
        for ($i = 0; $i < count($folders); $i++) {
            $children = sharing_query($db, "select folder_id from {$prefix}folderrights where folder_parent=? and login_id=?", array($folders[$i], $folder['login_id']))->fetchAll(PDO::FETCH_COLUMN);
            foreach ($children as $child) {
                $child = sharing_positive_id($child);
                if ($child === null) throw new InvalidArgumentException('Folder structure needs review before removing this share', 409);
                if (!isset($seen[$child])) {
                    $seen[$child] = true;
                    $folders[] = $child;
                }
            }
        }
        $placeholders = implode(',', array_fill(0, count($folders), '?'));
        $moves = array();
        foreach ($removed_users as $user_id) {
            // Another share still gives this person access, so leave their projects here.
            if (in_array($user_id, $remaining_users, true) || in_array($user_id, $shared_users, true)) continue;

            // A workspace root is only needed if this person owns a project to move.
            // Group members who have no projects here can still be removed without one.
            $owned = sharing_query($db, "select template_id from {$prefix}templaterights where user_id=? and role='creator' and folder in ($placeholders) LIMIT 1", array_merge(array($user_id), $folders))->fetchColumn();
            if ($owned === false) continue;
            $root = sharing_query($db, "select folder_id from {$prefix}folderdetails where login_id=? and folder_parent=0 and folder_name!=?", array($user_id, 'recyclebin'))->fetchColumn();
            if (sharing_positive_id($root) === null) throw new InvalidArgumentException('Recipient workspace is missing; share was not removed', 409);
            $moves[] = array($root, $user_id);
        }
        $moved = false;
        try {
            // Move only projects this person owns. Other collaborators' projects stay put.
            foreach ($moves as $move) {
                $changed = sharing_query($db, "update {$prefix}templaterights set folder=? where user_id=? and role='creator' and folder in ($placeholders)", array_merge($move, $folders));
                $moved = $moved || $changed->rowCount() > 0;
            }
            $removed = sharing_query($db, "delete from $table where folder_id=? and $column=? and role!='creator'", array($folder_id, $id));
            if ($removed->rowCount() < 1) throw new InvalidArgumentException('Share changed or is protected; reload before retrying', 409);
        } catch (Throwable $e) {
            if (!$can_rollback && $moved) {
                throw new RuntimeException('Share removal did not complete. Some owned projects were moved to their workspace.', 500, $e);
            }
            throw $e;
        }
    });
} catch (InvalidArgumentException | RuntimeException $e) {
    http_response_code($e->getCode());
    echo htmlspecialchars($e->getMessage(), ENT_QUOTES, 'UTF-8');
}
