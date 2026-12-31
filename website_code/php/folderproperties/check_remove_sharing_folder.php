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
 * check remove sharing template, returns nr of templates owned by user to be removed to be able to give warning
 *
 * @author Tom Reijnders
 * @version 1.0
 * @package
 */

require_once("../../../config.php");
require_once "../folder_status.php";
require_once "../folder_library.php";
require_once "../group_library.php";
require_once "../user_library.php";

if (empty($_SESSION['toolkits_logon_id']) || !isset($_SESSION['toolkits_logon_username']))
{
    _debug("Session is invalid or expired");
    http_response_code(403);
    die("Session is invalid or expired");
}

_load_language_file("/website_code/php/folderproperties/check_remove_sharing_folder.inc");

$id = sharing_positive_id(isset($_POST['id']) ? $_POST['id'] : null);
$folder_id = sharing_positive_id(isset($_POST['folder_id']) ? $_POST['folder_id'] : null);
$group_value = array_key_exists('group', $_POST) ? $_POST['group'] : 'false';
$self_value = array_key_exists('user_deleting_self', $_POST) ? $_POST['user_deleting_self'] : 'false';
$flags = array(true, 'true', 1, '1', false, 'false', 0, '0');

if ($folder_id === null || $id === null || !in_array($group_value, $flags, true) || !in_array($self_value, $flags, true)) {
    http_response_code(400);
    exit;
}
$group = in_array($group_value, array(true, 'true', 1, '1'), true) ? 'true' : 'false';
$removing_self = in_array($self_value, array(true, 'true', 1, '1'), true);
if(is_numeric($folder_id)) {

    if (can_remove_folder_share($folder_id, $id, $group !== 'false', $removing_self)) {
        $prefix = $xerte_toolkits_site->database_table_prefix;

        // Get shared groups
        $shared_groups = get_shared_groups_of_folder($folder_id, true);
        $shared_users = get_shared_users_of_folder($folder_id, true);
        if ($group !== "false")
        {
            // Remove the group from the list of shared groups
            $shared_groups = array_diff($shared_groups, array($id));
        }else{
            // Remove the user from the list of shared users
            $shared_users = array_diff($shared_users, array($id));
        }

        $users = array();
        foreach($shared_groups as $shared_group) {
            $users = array_merge($users, get_users_from_group($shared_group));
        }
        $users = array_map('intval', $users);
        $shared_users = array_map('intval', $shared_users);

        // Check if we want to remove group
        if ($group !== "false")
        {
            // Get users from group
            $removeusers = array_map('intval', get_users_from_group($id));
        }
        else
        {
            // Check if $id is in $users
            if (in_array($id, $users, true) !== false) {
                // User is in a shared group
                // No need to check the rest
                echo "OK";
                return;
            }
            else{
                $removeusers[] = $id;
            }
        }

        // For all users in $removeusers, move the projects to the root of the respective workspace
        $query_to_change_folder = "";
        $changeParams = array();
        foreach($removeusers as $user_id) {
            // Check if $id is in $users
            if (in_array($user_id, $users, true) !== false) {
                // User is in a shared group
                // No need to check the rest
                echo "OK";
                return;

            } else {
                // Get all templates of user in folder structure
                if (in_array($user_id, $shared_users, true) === false) {
                    // User is not in the list of shared users

                    $templates = get_all_templates_of_user_in_folder($folder_id, $user_id);

                    if (count($templates) > 0) {
                        if ($removing_self) {
                            echo YOU_HAVE_TEMPLATES_IN_FOLDER;
                        } else if ($group === "false") {
                            echo USER_HAS_TEMPLATES_IN_FOLDER;
                        } else {
                            echo GROUP_HAS_TEMPLATES_IN_FOLDER;
                        }
                        return;
                    }
                }
            }
        }
        echo "OK";
    } else {
        http_response_code(403);
        exit;
    }
}
