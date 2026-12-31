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
 * Is this the users first time in using XOT
 * @author Patrick Lockley
 * @version 1.0
 * @params string user's username
 * @return bool - Is this the users first time (have we ever come across this user before in XOT)
 * @package
 */
function check_if_first_time($username){
    global $xerte_toolkits_site;
    $query = "select login_id from {$xerte_toolkits_site->database_table_prefix}logindetails where username = ? ";
    $response = db_query_one($query, array($username));

	if(empty($response)) {
		return true;
	}
    return false;
}

/**
 *
 * Function get user info
 * get the user's database info
 * @author Patrick Lockley
 * @version 1.0
 * @return array - items of user info
 * @package
 */
function get_user_info(){

  global $xerte_toolkits_site;

  $row = db_query_one("SELECT firstname,surname,login_id,username,lastlogin FROM {$xerte_toolkits_site->database_table_prefix}logindetails WHERE username = ?", array($_SESSION['toolkits_logon_username']));

  if(!empty($row)) {
    return (array($row['firstname'],$row['surname'],$row['username'],$row['login_id'],$row['lastlogin']));
  }else{
    receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get users details", "Failed to get users details: User: " . $_SESSION['toolkits_logon_username'] . " Id: " . $_SESSION['toolkits_logon_id']);
  }

}


/**
 * 
 * Function get user id
 * get the user's database ID
 * @author Patrick Lockley
 * @version 1.0
 * @return number - The user's database id
 * @package
 */
function get_user_id(){

    global $xerte_toolkits_site;

    $row = db_query_one("SELECT login_id FROM {$xerte_toolkits_site->database_table_prefix}logindetails WHERE username = ?", array($_SESSION['toolkits_logon_username']));

    if(!empty($row)) { 
        return $row['login_id'];	
    }else{
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get users login ID number", "Failed to get users login ID number: User: " . $_SESSION['toolkits_logon_username']);
    }

}

/**
 * 
 * Function create user id
 * If a new user, create an ID
 * @author Patrick Lockley
 * @version 1.0
 * @return number - the user id
 * @package
 */

function create_user_id($username, $firstname, $surname){

    global $xerte_toolkits_site;

    $query = "insert into {$xerte_toolkits_site->database_table_prefix}logindetails (username, lastlogin, firstname, surname) values (?,?,?,?)";
    $res = db_query($query, array($username, date('Y-m-d'), $firstname, $surname));

    if($res){
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "SUCCESS", "Succeeded in creating users login ID", "Succeeded in creating users login ID: User: " . $username . " Id: " . get_user_id());
        return $res;

    }else{

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to create users login ID", "Failed to create users login ID: User: " . $username);

    }
    return false;
}

/**
 * 
 * Function recycle bin
 * looks for a reycle bin and if can't find one, make it.
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

function recycle_bin() {

    global $xerte_toolkits_site;

    $query = "select folder_name from {$xerte_toolkits_site->database_table_prefix}folderdetails where 
        folder_name = ? AND login_id = ?";
    $res = db_query($query, array("recyclebin", $_SESSION['toolkits_logon_id']));

    $root_folder = get_user_root_folder();

    if(sizeof($res)==0){

        $query = "insert into {$xerte_toolkits_site->database_table_prefix}folderdetails 
            (login_id,folder_parent,folder_name,date_created) values  (?,?,?,?)";
        $newid = db_query($query, array($_SESSION['toolkits_logon_id'], "0", "recyclebin", date('Y-m-d')) );

        if($newid !== false) {
            $query = "INSERT INTO {$xerte_toolkits_site->database_table_prefix}folderrights (folder_id, login_id, folder_parent, role) values (?,?,?,?)";
            $params = array($newid, $_SESSION['toolkits_logon_id'], "0", "creator");
            db_query($query, $params);

            receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "SUCCESS", "Succeeded in creating users recycle bin", "Succeeded in creating users recycle bin: User: " . $_SESSION['toolkits_logon_username']);

        }else{

            receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to create users recycle bin", "Failed to create users recycle bin: User: " . $_SESSION['toolkits_logon_username'] . " Id: " . $_SESSION['toolkits_logon_id']);

        }	

    }

}

/**
 * 
 * Function get recycle bin
 * Is this the users first time
 * @author Patrick Lockley
 * @version 1.0
 * @return number - folder id for the recycle bin
 * @package
 */

function get_recycle_bin(){

    global $xerte_toolkits_site;

    $prefix = $xerte_toolkits_site->database_table_prefix;
    
    $query = "select folder_id from {$prefix}folderdetails where folder_name= ? AND login_id = ?";
    $params = array('recyclebin', $_SESSION['toolkits_logon_id']);

    $row = db_query_one($query, $params);
    
    return $row['folder_id'];
}

/**
 * 
 * Function create a virtual root folder
 * Creates the root folder for the user
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

function create_a_virtual_root_folder(){

    global $xerte_toolkits_site;

    $prefix =  $xerte_toolkits_site->database_table_prefix ;
    
    $query = "insert into {$prefix}folderdetails (login_id,folder_parent,folder_name,date_created) values  (?,?,?,?)";
    $params = array($_SESSION['toolkits_logon_id'], "0", $_SESSION['toolkits_logon_username'], date('Y-m-d'));

    $newid = db_query($query, $params);
    if($newid !== false){
        $query = "INSERT INTO {$prefix}folderrights (folder_id, login_id, folder_parent, role) values (?,?,?,?)";
        $params = array($newid, $_SESSION['toolkits_logon_id'], "0", "creator");

        db_query($query, $params);

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "SUCCESS", "Succeeded in creating users root folder", "Succeeded in creating users root folder: User: " . $_SESSION['toolkits_logon_username']);

    }else{

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to create users root folder", "Failed to create users root folder: User: " . $_SESSION['toolkits_logon_username'] . " Id: " . $_SESSION['toolkits_logon_id']);

    }

}

/**
 * 
 * Function update user logon time
 * Modify the time the user last accessed the system
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

function update_user_logon_time(){

    global $xerte_toolkits_site;

    $prefix = $xerte_toolkits_site->database_table_prefix;
    
    $query = "UPDATE {$prefix}logindetails SET lastlogin = ? WHERE username = ?";
    $params = array(date('Y-m-d H:i:s'), $_SESSION['toolkits_logon_username']);

    if(db_query($query, $params) !== false){

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "SUCCESS", "Succeeded in updating users login time", "Succeeded in updating users login time: User: " . $_SESSION['toolkits_logon_username']);

    }else{

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "MINOR", "Failed to update users login time", "Failed to update users login time: User: " . $_SESSION['toolkits_logon_username'] . " Id: " . $_SESSION['toolkits_logon_id']);

    }

    $query = "UPDATE {$prefix}logindetails SET firstname = ?, surname = ?, disabled=0 WHERE username = ?";
    $params = array($_SESSION['toolkits_firstname'], $_SESSION['toolkits_surname'], $_SESSION['toolkits_logon_username'] ); 

    if(db_query($query, $params) !== false){

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "SUCCESS", "Succeeded in updating users name", "Succeeded in updating users name: User: " . $_SESSION['toolkits_logon_username']);

    }else{

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "MINOR", "Failed to update users name", "Failed to update users name: User: " . $_SESSION['toolkits_logon_username'] . " Id: " . $_SESSION['toolkits_logon_id']);

    }

}

/**
 * 
 * Function get user root folder
 * Get the id for the users root folder
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

function get_user_root_folder(){

    global $xerte_toolkits_site;

    $prefix =  $xerte_toolkits_site->database_table_prefix;
    $query = "select folder_id from {$prefix}folderdetails where login_id= ? AND folder_name = ?";
    $params = array($_SESSION['toolkits_logon_id'], $_SESSION['toolkits_logon_username']);

    $query_response = db_query($query, $params);

    if($query_response!=FALSE){

        $row = $query_response[0];

        return $row['folder_id'];

    }else{

        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get users root folder", "Failed to get users root folder: User: " . $_SESSION['toolkits_logon_username'] . " Id: " . $_SESSION['toolkits_logon_id']);

    }

}

function get_user_root_folder_id_by_username($username){

    global $xerte_toolkits_site;

    $prefix =  $xerte_toolkits_site->database_table_prefix;
    $query = "select folder_id from {$prefix}folderdetails fd, {$prefix}logindetails ld where fd.login_id = ld.login_id AND fd.folder_name = ld.username and ld.username = ?";
    $params = array($username);

    $query_response = db_query($query, $params);
    if($query_response!=FALSE){
        $row = $query_response[0];
        return $row['folder_id'];
    }else{
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get users root folder by username", "Failed to get users root folder: Username : " . $username);
    }

}

function get_user_root_folder_id_by_id($id){
    global $xerte_toolkits_site;

    $prefix =  $xerte_toolkits_site->database_table_prefix;
    $query = "select folder_id from {$prefix}folderdetails fd, {$prefix}logindetails ld where fd.login_id= ? AND fd.login_id = ld.login_id AND folder_name = ld.username";
    $params = array($id);

    $query_response = db_query($query, $params);
    if($query_response!=FALSE){
        $row = $query_response[0];
        return $row['folder_id'];
    }else{
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get users root folder by id", "Failed to get users root folder: User id : " . $id);
    }

}

function get_user_root_folder_record_by_id($id){
    global $xerte_toolkits_site;

    $prefix =  $xerte_toolkits_site->database_table_prefix;
    $query = "select * from {$prefix}folderdetails fd, {$prefix}logindetails ld where fd.login_id= ? AND fd.login_id = ld.login_id AND folder_name = ld.username";
    $params = array($id);

    $query_response = db_query($query, $params);
    if($query_response!=FALSE){
        $row = $query_response[0];
        return $row;
    }else{
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get users root folder record by id", "Failed to get users root folder record: User id : " . $id);
    }

}

/**
 * Function is user admin
 * Is this user set as an administrator
 * @author Patrick Lockley
 * @version 1.0
 * @return bool - Is this user an administrator?
 * @package
 */
function is_user_admin(){
    // to allow everthing that isn't converted to is_user_permitted
	return is_user_permitted();
}

function userHasAdminRights()
{
    $toolkits_logon_id = $_SESSION['toolkits_logon_id'];
    $roles = getRolesFromUser($toolkits_logon_id);
    if (count($roles) == 0) {
        return false;
    }
    return true;
}

function getRolesFromUser($userID){
	global $xerte_toolkits_site;
	
	$prefix = $xerte_toolkits_site->database_table_prefix;
	$query = "select name from {$prefix}role join {$prefix}logindetailsrole on {$prefix}role.roleid={$prefix}logindetailsrole.roleid where {$prefix}logindetailsrole.userid=?;";
	$params = array($userID);
	$result = db_query($query, $params);

	//put the roles in a indexed array for easy access
	$roles = array();
	foreach($result as $role){
		$roles[] = $role['name'];
	}
	return $roles;
}

/**
 * check if the user has any roles that are allowed
 * @param mixed $neededRoles all roles(rolename) that are permitted except super because it can access everything
 */
function is_user_permitted(... $neededRoles){

	if(!isset($_SESSION['toolkits_logon_id'])) 
		return false;

    // allow old admin account to do everything
    if($_SESSION['toolkits_logon_id'] == "site_administrator")
        return true;

    if (!isset($_SESSION['elevated']) || ! $_SESSION['elevated'])
    {
        return false;
    }

	$toolkits_logon_id = $_SESSION['toolkits_logon_id'];
	$roles = getRolesFromUser($toolkits_logon_id);

	// allows a user with the super role to do everything
	if(in_array("super", $roles, true))
		return true;

	foreach($neededRoles as $neededRole)
		if(in_array($neededRole, $roles, true))
			return true;

	return false;
}

/** Reject incomplete IDs such as "12abc" instead of treating them as ID 12. */
function sharing_positive_id($value)
{
    if ((!is_int($value) && !is_string($value)) || !ctype_digit((string) $value)) {
        return null;
    }
    $id = filter_var(ltrim((string) $value, '0'), FILTER_VALIDATE_INT, array('options' => array('min_range' => 1)));
    return $id === false ? null : $id;
}

/**
 * Save a project or folder share after checking the IDs, role and permission.
 * Project forms have separate add/update actions; the folder form uses one for both.
 */
function sharing_change($kind, array $params, $mode)
{
    require_once __DIR__ . '/template_status.php';
    require_once __DIR__ . '/folder_status.php';
    global $xerte_toolkits_site;
    $folder = $kind === 'folder';
    $resource_key = $folder ? 'folder_id' : 'template_id';
    $raw_id = isset($params[$resource_key]) ? $params[$resource_key] : null;
    // The folder popup uses a name such as "12_folder"; project requests send just "12".
    if ($folder && is_string($raw_id) && preg_match('/^([0-9]+)_folder$/D', $raw_id, $matches)) {
        $raw_id = $matches[1];
    }
    $resource_id = sharing_positive_id($raw_id);
    $id = sharing_positive_id(isset($params['id']) ? $params['id'] : null);
    $group_value = array_key_exists('group', $params) ? $params['group'] : false;
    $group = in_array($group_value, array(true, 'true', 1, '1'), true);
    $role = array_key_exists('role', $params) ? $params['role'] : ($mode === 'add' ? 'editor' : null);
    // Validate before writing anything. "creator" is reserved for ownership changes.
    if ($resource_id === null || $id === null
        || !in_array($group_value, array(true, 'true', 1, '1', false, 'false', 0, '0'), true)) {
        throw new InvalidArgumentException('Positive resource and recipient IDs and a valid group flag required', 400);
    }
    if (!in_array($role, array('co-author', 'editor', 'read-only'), true)) {
        throw new InvalidArgumentException('Unsupported sharing role', 400);
    }
    if (empty($_SESSION['toolkits_logon_id']) || (!is_user_permitted('projectadmin')
        && !($folder ? is_user_creator_or_coauthor_folder($resource_id) : is_user_creator_or_coauthor($resource_id)))) {
        throw new InvalidArgumentException('No access', 403);
    }

    $prefix = $xerte_toolkits_site->database_table_prefix;
    $resource_table = $prefix . ($folder ? 'folderdetails' : 'templatedetails');
    $owner_column = $folder ? 'login_id' : 'creator_id';
    return sharing_transaction($kind, $resource_id, function ($db, $resource) use ($folder, $resource_key, $resource_id, $id, $group, $role, $mode, $prefix, $resource_table, $owner_column) {
        // Check again after waiting: another request may have changed this user's access.
        if (!is_user_permitted('projectadmin') && !($folder ? is_user_creator_or_coauthor_folder($resource_id) : is_user_creator_or_coauthor($resource_id))) {
            throw new InvalidArgumentException('No access', 403);
        }
        if (sharing_positive_id($resource[$owner_column]) === null) {
            throw new InvalidArgumentException('Resource ownership needs repair before sharing can change', 409);
        }
        $table = $prefix . ($folder ? ($group ? 'folder_group_rights' : 'folderrights') : ($group ? 'template_group_rights' : 'templaterights'));
        $recipient_column = $group ? 'group_id' : ($folder ? 'login_id' : 'user_id');
        $where = "$resource_key = ? and $recipient_column = ?";
        $rights = sharing_query($db, "select role from $table where $where", array($resource_id, $id))->fetchAll(PDO::FETCH_ASSOC);

        // Sharing must not replace or downgrade the owner. Check both the saved
        // owner ID and creator entries, since permission checks use both forms.
        if ((!$group && (string) $resource[$owner_column] === (string) $id)
            || in_array('creator', array_column($rights, 'role'), true)) {
            throw new InvalidArgumentException('Ownership cannot be changed through sharing', 403);
        }
        if (count($rights) > 1) {
            throw new InvalidArgumentException('Duplicate sharing records need review before this share can change', 409);
        }
        if ($mode === 'update' && empty($rights)) {
            throw new InvalidArgumentException('Direct share not found', 404);
        }
        // Repeating the same add is already complete. A different role must use the
        // update action, so retrying an old add cannot undo a later role change.
        if ($mode === 'add' && !empty($rights) && $rights[0]['role'] !== $role) {
            throw new InvalidArgumentException('Recipient already has a direct share', 409);
        }
        $recipient = $group
            ? sharing_query($db, "select group_name from {$prefix}user_groups where group_id = ?", array($id))->fetch(PDO::FETCH_ASSOC)
            : sharing_query($db, "select firstname, surname, username, disabled from {$prefix}logindetails where login_id = ?", array($id))->fetch(PDO::FETCH_ASSOC);
        // New shares require an active account. Existing shares remain manageable
        // after an account is disabled, including reducing that person's access.
        if (!$recipient || (!$group && empty($rights) && (string) $recipient['disabled'] !== '0')) {
            throw new InvalidArgumentException('Recipient does not exist or cannot receive a new share', 400);
        }

        if (!empty($rights) && $rights[0]['role'] !== $role) {
            // Change the role without moving the item or replacing the user's notes.
            $guard = " and role != 'creator'";
            $values = array($role, $resource_id, $id);
            if (!$group) {
                $guard .= " and $recipient_column NOT IN (select $owner_column from $resource_table where $resource_key = ?)";
                $values[] = $resource_id;
            }
            $result = sharing_query($db, "update $table set role = ? where $where$guard", $values);
            if ($result->rowCount() !== 1) {
                throw new InvalidArgumentException('Sharing changed during the request; reload and retry', 409);
            }
        } elseif (empty($rights) && $group) {
            // A group has no personal workspace, so its share needs no folder placement.
            sharing_query($db, "INSERT INTO $table ($resource_key, group_id, role) VALUES (?,?,?)", array($resource_id, $id, $role));
        } elseif (empty($rights)) {
            // Place a newly shared item in the recipient's own workspace root.
            $root = sharing_query($db, "select folder_id from {$prefix}folderdetails where login_id = ? and folder_parent = 0 and folder_name != ?", array($id, 'recyclebin'))->fetch(PDO::FETCH_ASSOC);
            $root_id = $root ? sharing_positive_id($root['folder_id']) : null;
            if ($root_id === null) {
                throw new InvalidArgumentException('Recipient has no workspace root', 409);
            }
            $placement_column = $folder ? 'folder_parent' : 'folder';
            sharing_query($db, "INSERT INTO $table ($resource_key, $recipient_column, role, $placement_column) VALUES (?,?,?,?)", array($resource_id, $id, $role, $root_id));
        }
        return array('group' => $group, 'recipient' => $recipient);
    });
}
