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
 * function get maximum template number, finds the highest template number
 *
 * @author Patrick Lockley
 * @version 1.0
 * 
 * @package
 */

require_once(dirname(__FILE__) . "/Html2Text.php");
require_once(dirname(__FILE__) . "/url_library.php");

function get_template_type($template_id){

    global $xerte_toolkits_site;

    $row = db_query_one("SELECT template_framework as frame, {$xerte_toolkits_site->database_table_prefix}originaltemplatesdetails.template_name as tname FROM {$xerte_toolkits_site->database_table_prefix}templatedetails, {$xerte_toolkits_site->database_table_prefix}originaltemplatesdetails WHERE {$xerte_toolkits_site->database_table_prefix}templatedetails.template_type_id =  {$xerte_toolkits_site->database_table_prefix}originaltemplatesdetails.template_type_id and template_id = ?", array($template_id));

    if($row == false) {
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get template type", "Failed to get the template type");
    }
    else {
        return $row['frame'] . "_" . $row['tname'];
    }

}

/**
 * @param $template_id
 *
 * Get the sub pages of a template in an array. If the array is empty, show all subpages
 *
 */
function  get_template_pagelist($template_id)
{
    global $xerte_toolkits_site;

    $row = db_query_one("SELECT otd.* FROM {$xerte_toolkits_site->database_table_prefix}templatedetails td, {$xerte_toolkits_site->database_table_prefix}originaltemplatesdetails otd WHERE td.template_type_id = otd.template_type_id and td.template_id = ?", array($template_id));

    if($row == false) {
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get template type", "Failed to get the template type");
        return array();
    }
    else {
        $sub_pages_str = $row['template_sub_pages'];
        if ($sub_pages_str != null && $sub_pages_str != "") {
            $disable_advanced = false;
            $pos = strpos($sub_pages_str, "disable_advanced");
            if ($pos !== false)
            {
                $sub_pages_str = substr($sub_pages_str, 17); // Get rid of 'disable_advanced,'
                $disable_advanced = true;
            }
            $simple_lo_page = false;
            $pos = strpos($sub_pages_str, "simple_lo_page");
            if ($pos !== false)
            {
                $sub_pages_str = substr($sub_pages_str, 15); // Get rid of 'simple_lo_page,'
                $simple_lo_page = true;
            }
            $sub_pages = explode(',', $sub_pages_str);
        }
        else{
            $sub_pages = array();
        }
        return $sub_pages;
    }
}

function get_template_disable_advanced($template_id)
{
    global $xerte_toolkits_site;

    $row = db_query_one("SELECT otd.* FROM {$xerte_toolkits_site->database_table_prefix}templatedetails td, {$xerte_toolkits_site->database_table_prefix}originaltemplatesdetails otd WHERE td.template_type_id = otd.template_type_id and td.template_id = ?", array($template_id));

    if($row == false) {
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get template type", "Failed to get the template type");
        return array();
    }
    else {
        $sub_pages_str = $row['template_sub_pages'];
        $disable_advanced = false;
        if ($sub_pages_str != null && $sub_pages_str != "") {
            $pos = strpos($sub_pages_str, "disable_advanced");
            if ($pos !== false)
            {
                $disable_advanced = true;
            }
        }
        return $disable_advanced;
    }
}



function get_template_simple_lo_page($template_id)
{
    global $xerte_toolkits_site;

    $row = db_query_one("SELECT otd.* FROM {$xerte_toolkits_site->database_table_prefix}templatedetails td, {$xerte_toolkits_site->database_table_prefix}originaltemplatesdetails otd WHERE td.template_type_id = otd.template_type_id and td.template_id = ?", array($template_id));

    if($row == false) {
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get template type", "Failed to get the template type");
        return array();
    }
    else {
        $sub_pages_str = $row['template_sub_pages'];
        $simple_lo_page = false;
        if ($sub_pages_str != null && $sub_pages_str != "") {
            $pos = strpos($sub_pages_str, "simple_lo_page");
            if ($pos !== false)
            {
                $simple_lo_page = true;
            }
        }
        return $simple_lo_page;
    }
}


function get_template_creator_username($template_id){

    global $xerte_toolkits_site;

    $row = db_query_one("SELECT ld.username FROM {$xerte_toolkits_site->database_table_prefix}templatedetails td, {$xerte_toolkits_site->database_table_prefix}logindetails ld WHERE td.template_id = ? and td.creator_id=ld.login_id", array($template_id));

    if($row == false) {
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get creator username", "Failed to get the username of the template's creator");
    }
    else {
        return $row['username'];
    }

}



function get_default_engine($template_id)
{
    global $xerte_toolkits_site;

    $row = db_query_one("SELECT td.extra_flags  FROM {$xerte_toolkits_site->database_table_prefix}templatedetails td WHERE td.template_id = ?", array($template_id));

    if($row == false) {
        receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get default template engine", "Failed to get the default template engine");
    }
    else
    {
        $engine='javascript';
        $extra_flags = explode(";", $row['extra_flags']);
        foreach($extra_flags as $flag)
        {
            $parameter = explode("=", $flag);
            switch($parameter[0])
            {
                case 'engine':
                    $engine = $parameter[1];
                    break;
            }
        }

        return $engine;
    }
}

function get_template_data_as_xmlstring($template_id, $creator_user_name="", $template_type_name="")
{
    global $xerte_toolkits_site;

    // Check parameters
    if ($creator_user_name == "" || $template_type_name == "") {
        $prefix = $xerte_toolkits_site->database_table_prefix;
        $q = "SELECT ld.username, otd.template_name FROM {$prefix}templatedetails td, {$prefix}originaltemplatesdetails, {$prefix}logindetails ld WHERE td.template_id = ? and td.creator_id=ld.login_id and td.template_type_id=otd.template_type_id";
        $params = array($template_id);

        $row = db_query_one($q, $params);

        if ($row == false) {
            receive_message($_SESSION['toolkits_logon_username'], "ADMIN", "CRITICAL", "Failed to get data as xml", "Failed to get the data as xml");
            return "";
        } else {
            $creator_user_name = $row['username'];
            $template_type_name = $row['template_name'];
        }
    }

    // Construct file name
    $template_dir = $xerte_toolkits_site->users_file_area_full . $template_id . "-" . $creator_user_name . "-" . $template_type_name . "/";
    $dataFilename = $template_dir . "data.xml";

    if (file_exists($dataFilename)) {

        $data = file_get_contents($dataFilename);
    } else {
        $data = "";
    }
    return $data;
}

function get_template_data_as_xml($template_id, $creator_user_name="", $template_type_name="")
{
    $xml = "";
    $dataXml = get_template_data_as_xmlstring($template_id, $creator_user_name, $template_type_name);
    if (strlen($dataXml) > 0)
    {
        // Convert to JSON
        $xml = simplexml_load_string($dataXml);
    }
    return $xml;
}

function change_copied_xml($xmlfile)
{
    $contents = @file_get_contents($xmlfile);
    if ($contents === false) return false;
    $xml = @simplexml_load_string($contents);
    if ($xml === false) return false;
    if ((string)$xml['oaiPmhAgree'] === 'true')
    {
        $xml['oaiPmhAgree'] = 'false';
    }
    return @$xml->asXML($xmlfile);
}

function get_meta_data($template_id, $template_name, $creator_user_name="", $template_type_name="", $template_owner="")
{
    global $config;
    global $xerte_toolkits_site;

    $xml = get_template_data_as_xml($template_id, $creator_user_name, $template_type_name);
    if (gettype($xml) !== "object")
    {
        return false;
    }
    $xerteMetaObj = new stdClass();

    $html = new \Html2Text\Html2Text((string)$xml['name']);
    $xerteMetaObj->name = $html->getText();
    if (trim($xerteMetaObj->name) == "")
    {
        $xerteMetaObj->name = str_replace("_", " ", $template_name);
    }

    if (isset($xml['educode']))
    {
        $xerteMetaObj->educode = (string)$xml['educode'];
    }
    else{
        $xerteMetaObj->educode = "";
    }
    //if (isset($xml['metaLevel']))
    //{
    //    $xerteMetaObj->level = "HBO";// (string)$xml['metaLevel'];
    //    $xerteMetaObj->levelId = "be140797-803f-4b9e-81cc-5572c711e09c"; // (string)$xml['metaLevelId'];
    //}
    //else
    //{
    //    $xerteMetaObj->level = 12;
    //}
    if (isset($xml['metaThumbnail']))
    {
        $xerteMetaObj->thumbnail = (string)$xml['metaThumbnail'];
        if (strpos($xerteMetaObj->thumbnail, "FileLocation") >= 0)
        {
            // Construct file name
            $template_dir = $xerte_toolkits_site->site_url . $xerte_toolkits_site->users_file_area_short . $template_id . "-" . $creator_user_name . "-" . $template_type_name . "/";
            $xerteMetaObj->thumbnail = str_replace("FileLocation + ", $template_dir, $xerteMetaObj->thumbnail);
            $xerteMetaObj->thumbnail = str_replace("'", "", $xerteMetaObj->thumbnail);
        }
        if (strpos($xerteMetaObj->thumbnail, "http") === false)
        {
            // No URL, invalid
            // Kludge, because this code was moved from oai_pmh
            if (isset($config['thumbnail']))
            {
                $xerteMetaObj->thumbnail = $config['thumbnail'];
            }
        }
    }
    else
    {
        // Kludge, because this code was moved from oai_pmh
        if (isset($config['thumbnail']))
        {
            $xerteMetaObj->thumbnail = $config['thumbnail'];
        }
    }
    if (isset($xml['course']))
        $xerteMetaObj->course = (string)$xml['course'];
    else
        $xerteMetaObj->course = 'unknown';

    if (isset($xml['module']))
        $xerteMetaObj->module = (string)$xml['module'];
    else
        $xerteMetaObj->module = '';
    if (isset($xml['metaDescription']))
        $xerteMetaObj->description = (string)$xml['metaDescription'];
    else
        $xerteMetaObj->description = '';
    if (isset($xml['oaiPmhAgree']))
        if ((string)$xml['oaiPmhAgree'] == 'true' )
            $xerteMetaObj->oaiPmhAgree = true;
        else
            $xerteMetaObj->oaiPmhAgree = false;
    else
        $xerteMetaObj->oaiPmhAgree = false;
    if (isset($xml['metaKeywords']))
        $xerteMetaObj->keywords = (string)$xml['metaKeywords'];
    else
        $xerteMetaObj->keywords = '';
    if (isset($xml['metaAuthor']) && ((isset($xml['metaAuthorInclude']) && $xml['metaAuthorInclude'] == 'true') || !isset($xml['metaAuthorInclude']))) {
        if ((string)$xml['metaAuthor'] == "") {
            $xerteMetaObj->author = $template_owner;
        } else {
            $xerteMetaObj->author = (string)$xml['metaAuthor'];
        }
    }
    else {
        // Kludge, because this code was moved from oai_pmh
        if (isset($config['institute'])) {
            $xerteMetaObj->author = $config['institute'];
        }
    }
    //TODO check domain ^ level make sure they return "unknown"
    if (isset($xml['category']) || isset($xml['metaCategory'])) {
        if (isset($xml['metaCategory'])) {
            $cat = (string)$xml['metaCategory'];
        } else {
            $cat = (string)$xml['category'];
        }
        $cat = explode("|", $cat);
        $response = array();
        $xerteMetaObj->domain = array();
        $xerteMetaObj->domainId = array();
        $xerteMetaObj->domainSource = array();
        $q = "select * from {$xerte_toolkits_site->database_table_prefix}oai_categories where label=?";
        // query oai_categories
        foreach ($cat as $value){
            $params = array($value);
            $response[] = db_query_one($q, $params);
        }
        $parents = array();
        foreach ($response as $data){
            if ($data !== false and $data !== null) {
                $xerteMetaObj->domain[] = $data["label"];
                $xerteMetaObj->domainId[] = $data["taxon"];
                $xerteMetaObj->domainSource[] = $data["source_url"];
                while ($data["parent_id"] !== null and !in_array($data["parent_id"], $parents)){
                    $parents[] = $data["parent_id"];
                    $q = "select * from {$xerte_toolkits_site->database_table_prefix}oai_categories where category_id=?";
                    $params = array($data["parent_id"]);
                    $data = db_query_one($q, $params);
                }
            }
        }
        if (!empty($parents)){
            $parents_str = implode(",", $parents);
            $q = "select taxon, label, source_url from {$xerte_toolkits_site->database_table_prefix}oai_categories where category_id in ($parents_str) ORDER BY FIND_IN_SET(category_id,'{$parents_str}') ";
            $response = db_query($q);
            foreach ($response as $data){
                $xerteMetaObj->domain[] = $data["label"];
                $xerteMetaObj->domainId[] = $data["taxon"];
                $xerteMetaObj->domainSource[] = $data["source_url"];
            }
        }

        //only "unknown if there are no valid entries"
        if (empty($xerteMetaObj->domain)){
            $xerteMetaObj->domain = 'unknown';
        }
    }
    else
        $xerteMetaObj->domain = 'unknown';

    if (isset($xml['metaEducation'])) {
        // query oai-education
        $edu = explode("|", (string)$xml["metaEducation"]);
        $response = array();
        $xerteMetaObj->level = array();
        $xerteMetaObj->levelId = array();
        $q = "select * from {$xerte_toolkits_site->database_table_prefix}oai_education where label=?";

        foreach ($edu as $value){
            $params = array($value);
            $response[] = db_query_one($q, $params);
        }
        $parents = array();
        foreach ($response as $data){
            if ($data !== false and $data !== null) {
                $xerteMetaObj->level[] = $data["label"];
                $xerteMetaObj->levelId[] = $data["term_id"];
                while ($data["parent_id"] !== null and !in_array($data["parent_id"], $parents)){
                    $parents[] = $data["parent_id"];
                    $q = "select * from {$xerte_toolkits_site->database_table_prefix}oai_education where education_id=?";
                    $params = array($data["parent_id"]);
                    $data = db_query_one($q, $params);
                }
            }
        }
        if (!empty($parents)){
            $parents_str = implode(",", $parents);
            $q = "select term_id, label from {$xerte_toolkits_site->database_table_prefix}oai_education where education_id in ($parents_str) ORDER BY FIND_IN_SET(education_id,'{$parents_str}') ";
            $response = db_query($q);
            foreach ($response as $data){
                $xerteMetaObj->level[] = $data["label"];
                $xerteMetaObj->levelId[] = $data["term_id"];
            }
        }

        //only "unknown if there are no valid entries"
        if (empty($xerteMetaObj->level)){
            $xerteMetaObj->level = 'unknown';
        }
    }
    else
        $xerteMetaObj->level = 'unknown';

    $xerteMetaObj->language = (string)$xml['language'];
    // Kludge, because this code was moved from oai_pmh
    if (isset($config['institute'])) {
        $xerteMetaObj->publisher = $config['institute'];
    }

    // Check syndication
    $q = "select * from {$xerte_toolkits_site->database_table_prefix}templatesyndication where template_id=?";
    $params = array($template_id);
    $syndication = db_query_one($q, $params);
    if ($syndication !== false && $syndication!= null)
    {
        $xerteMetaObj->rights = $syndication['license'];
        $xerteMetaObj->download = ($syndication['export'] == 'true' ? true : false);
        if ($xerteMetaObj->download)
        {
            $xerteMetaObj->downloadUrl = $xerte_toolkits_site->site_url . url_return("export", $template_id);
        }
        $q = "select * from {$xerte_toolkits_site->database_table_prefix}oai_rights where label=?";
        $params = array( $syndication['license']);
        $rights = db_query_one($q, $params);
        if ($rights !== false && $rights !== null) {
            $xerteMetaObj->rightsId = $rights['term_id'];
        }
        else{
            $xerteMetaObj->rightsId = 'yes';
        }
    }
    else
    {
        $xerteMetaObj->rights = "";
        $xerteMetaObj->rightsId = "";
        $xerteMetaObj->download = false;
    }
    return $xerteMetaObj;
}

/** Find the project's folder from its owner and type, rather than a path from the browser. */
function project_gift_path($id, $username, $type, $existing)
{
    global $xerte_toolkits_site;
    foreach (array($username, $type) as $component) {
        if (!is_string($component) || $component === '' || strpbrk($component, "/\\\0:") !== false) {
            throw new InvalidArgumentException('Invalid project directory', 409);
        }
    }
    $root = realpath($xerte_toolkits_site->users_file_area_full);
    if ($root === false) throw new RuntimeException('Project file area is unavailable', 500);
    $path = $root . DIRECTORY_SEPARATOR . $id . '-' . $username . '-' . $type;
    clearstatcache(true);
    $resolved = realpath($path);
    if ($existing && ($resolved !== $path || !is_dir($path))) {
        throw new InvalidArgumentException('Project directory is missing or redirected', 409);
    }
    if (!$existing && ($resolved !== false || is_link($path) || @readlink($path) !== false)) {
        throw new InvalidArgumentException('Recipient project directory already exists', 409);
    }
    return $path;
}

/** If copying failed, remove only the new copy's files and leave the original project alone. */
function project_gift_remove_copy($path)
{
    clearstatcache(true);
    if (!file_exists($path)) return;
    if (realpath($path) !== $path || !is_dir($path)) {
        throw new RuntimeException('Copy failed; its temporary project files need manual review', 500);
    }
    foreach (new DirectoryIterator($path) as $file) {
        if ($file->isDot()) continue;
        $child = $file->getPathname();
        if ($file->isDir()) project_gift_remove_copy($child);
        elseif (!@unlink($child)) throw new RuntimeException('Unable to remove the failed copy files', 500);
    }
    if (!@rmdir($path)) throw new RuntimeException('Unable to remove the failed copy directory', 500);
}

/**
 * Give away the original project, or give the recipient a separate private copy.
 * Do not report success until both the database changes and file operation succeed.
 */
function project_gift($project_id, $recipient_id, $action)
{
    global $xerte_toolkits_site;
    $project_id = sharing_positive_id($project_id);
    $recipient_id = sharing_positive_id($recipient_id);
    if ($project_id === null || $recipient_id === null || !in_array($action, array('give', 'keep', 'copy'), true)) {
        throw new InvalidArgumentException('Valid project, recipient and give/copy action required', 400);
    }
    if (empty($_SESSION['toolkits_logon_id']) || (!is_user_permitted('projectadmin') && !is_user_creator_or_coauthor($project_id))) {
        throw new InvalidArgumentException('No access', 403);
    }
    $prefix = $xerte_toolkits_site->database_table_prefix;
    // Remember only the paths moved or created by this request. The failure handler
    // below can then restore a move or remove an unfinished copy.
    $old_path = null; $new_path = null; $renamed = false; $copy_started = false;
    $undo = array('owner' => null, 'folder' => null, 'recipient_rows' => array(), 'recipient_removed' => false, 'owner_changed' => false, 'copy_id' => null);
    return sharing_transaction('project', $project_id, function ($db, $project) use ($project_id, $recipient_id, $action, $prefix, &$old_path, &$new_path, &$renamed, &$copy_started, &$undo) {
        if (!is_user_permitted('projectadmin') && !is_user_creator_or_coauthor($project_id)) {
            throw new InvalidArgumentException('No access', 403);
        }

        // The recipient must be able to receive the project in their own workspace.
        $recipient = sharing_query($db, "select * from {$prefix}logindetails where login_id=? and disabled=0", array($recipient_id))->fetch(PDO::FETCH_ASSOC);
        $root = sharing_query($db, "select folder_id from {$prefix}folderdetails where login_id=? and folder_parent=0 and folder_name!=?", array($recipient_id, 'recyclebin'))->fetchColumn();
        if (!$recipient || sharing_positive_id($root) === null) {
            throw new InvalidArgumentException('Recipient must be active and have a workspace root', 400);
        }

        // Find the original folder using its saved owner and type. The caller may
        // be a co-author, so their username is not necessarily the folder's username.
        $type = sharing_query($db, "select o.template_name, o.template_framework, l.username, l.firstname, l.surname from {$prefix}originaltemplatesdetails o join {$prefix}logindetails l on l.login_id=? where o.template_type_id=?", array($project['creator_id'], $project['template_type_id']))->fetch(PDO::FETCH_ASSOC);
        if (!$type) throw new InvalidArgumentException('Project owner or template type is missing', 409);
        $old_path = project_gift_path($project_id, $type['username'], $type['template_name'], true);

        if ($action === 'give') {
            // There must be one creator entry matching the saved owner. Transfer
            // that entry only; updating every sharing row would overwrite collaborators.
            $owners = sharing_query($db, "select user_id, role, folder from {$prefix}templaterights where template_id=? and role='creator'", array($project_id))->fetchAll(PDO::FETCH_ASSOC);
            if (count($owners) !== 1 || (string) $owners[0]['user_id'] !== (string) $project['creator_id'] || $owners[0]['role'] !== 'creator') {
                throw new InvalidArgumentException('Project owner record is inconsistent', 409);
            }
            if ((string) $project['creator_id'] === (string) $recipient_id) return $recipient;
            $new_path = project_gift_path($project_id, $recipient['username'], $type['template_name'], false);

            // Claim the original folder before changing ownership. If moving it
            // fails, no sharing rows have changed, even on older storage engines.
            if (!@rename($old_path, $new_path)) throw new RuntimeException('Unable to move project files to the recipient', 500);
            $renamed = true;
            $undo['owner'] = $project['creator_id'];
            $undo['folder'] = $owners[0]['folder'];
            $undo['recipient_rows'] = sharing_query($db, "select role, folder, notes from {$prefix}templaterights where template_id=? and user_id=? and role!='creator'", array($project_id, $recipient_id))->fetchAll(PDO::FETCH_ASSOC);

            // The new owner may already be an editor. Remove that extra entry, then
            // change only the old owner's entry and leave everyone else's entries alone.
            $removed = sharing_query($db, "delete from {$prefix}templaterights where template_id=? and user_id=? and role!='creator'", array($project_id, $recipient_id));
            $undo['recipient_removed'] = $removed->rowCount() > 0;
            $changed = sharing_query($db, "update {$prefix}templaterights set user_id=?, folder=? where template_id=? and user_id=? and role='creator'", array($recipient_id, $root, $project_id, $project['creator_id']));
            if ($changed->rowCount() !== 1) throw new RuntimeException('Unable to transfer the owner grant', 500);
            $undo['owner_changed'] = true;
            $changed = sharing_query($db, "update {$prefix}templatedetails set creator_id=? where template_id=? and creator_id=?", array($recipient_id, $project_id, $project['creator_id']));
            if ($changed->rowCount() !== 1) throw new RuntimeException('Unable to transfer project ownership', 500);
        } else {
            // A copy is a new private project with one owner. Leave the original
            // project's owner and collaborators unchanged.
            if (!in_array($type['template_framework'], array('xerte', 'site', 'decision'), true)) {
                throw new InvalidArgumentException('This template type cannot be copied', 400);
            }
            $name = $project['template_name'] . '_' . $project_id . '_' . $type['firstname'] . '_' . $type['surname'];
            sharing_query($db, "INSERT INTO {$prefix}templatedetails (creator_id,template_type_id,template_name,date_created,date_modified,date_accessed,number_of_uses,access_to_whom,extra_flags) VALUES (?,?,?,?,?,?,?,?,?)",
                array($recipient_id, $project['template_type_id'], $name, date('Y-m-d'), date('Y-m-d'), date('Y-m-d'), 0, 'Private', $project['extra_flags']));
            $new_id = sharing_positive_id($db->lastInsertId());
            if ($new_id === null) throw new RuntimeException('Unable to identify the project copy', 500);
            $undo['copy_id'] = $new_id;
            sharing_query($db, "INSERT INTO {$prefix}templaterights (template_id,user_id,role,folder,notes) VALUES (?,?,?,?,?)", array($new_id, $recipient_id, 'creator', $root, ''));
            $new_path = project_gift_path($new_id, $recipient['username'], $type['template_name'], false);
            $copy_started = true;
            $duplicate = 'duplicate_template_' . $type['template_framework'];
            // Supply the usernames directly: the new row is not committed yet, so
            // the copier cannot look it up through a different database connection.
            if (!$duplicate($new_id, $project_id, $type['template_name'], $recipient['username'], $type['username'])) {
                throw new RuntimeException('Unable to copy all project files', 500);
            }
        }
        return $recipient;
    }, function ($db, $database_undone) use ($prefix, $project_id, $recipient_id, &$old_path, &$new_path, &$renamed, &$copy_started, &$undo) {
        // On tables without rollback, restore only the rows this request changed.
        // Do this before moving files back so ownership and folder names agree.
        if (!$database_undone) {
            try {
                if ($undo['owner_changed']) {
                    $restored = sharing_query($db, "update {$prefix}templaterights set user_id=?, folder=? where template_id=? and user_id=? and role='creator'", array($undo['owner'], $undo['folder'], $project_id, $recipient_id));
                    if ($restored->rowCount() !== 1) throw new RuntimeException('Unable to restore the owner entry', 500);
                    sharing_query($db, "update {$prefix}templatedetails set creator_id=? where template_id=? and creator_id=?", array($undo['owner'], $project_id, $recipient_id));
                }
                if ($undo['recipient_removed']) {
                    foreach ($undo['recipient_rows'] as $row) {
                        sharing_query($db, "INSERT INTO {$prefix}templaterights (template_id,user_id,role,folder,notes) VALUES (?,?,?,?,?)", array($project_id, $recipient_id, $row['role'], $row['folder'], $row['notes']));
                    }
                }
                if ($undo['copy_id'] !== null) {
                    sharing_query($db, "delete from {$prefix}templaterights where template_id=?", array($undo['copy_id']));
                    sharing_query($db, "delete from {$prefix}templatedetails where template_id=? and creator_id=?", array($undo['copy_id'], $recipient_id));
                }
            } catch (Throwable $e) {
                throw new RuntimeException('Project changes could not be restored; manual recovery is needed', 500, $e);
            }
        }
        // Restore a moved folder, or remove only the files belonging to a failed copy.
        if ($renamed && !@rename($new_path, $old_path)) {
            throw new RuntimeException('Transfer failed; project files need manual recovery', 500);
        }
        if ($copy_started) project_gift_remove_copy($new_path);
    });
}
