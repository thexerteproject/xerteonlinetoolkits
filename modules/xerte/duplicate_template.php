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
 * duplicate page, allows the site to duplicate a xerte module
 *
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

$temp_dir_path="";
$temp_new_path="";

/**
 * 
 * Function create folder loop
 * This function creates folders needed when duplicating a template
 * @param string $foldername - the path to this folder
 * @param number $looplevel - a number to make sure that we enter and leave each folder correctly
 * @version 1.0
 * @author Patrick Lockley
 */

function create_folder_loop_xerte($dir_path,$new_path){

    $folder_name = @opendir($dir_path);
    if ($folder_name === false) return false;

    while(false !== ($f = readdir($folder_name))){
        $full = $dir_path . $f;
        if(is_dir($full)){
            if(($f!=".")&&($f!="..")){
                $temp_new_path = $new_path . $f . "/";
                if(@mkdir($temp_new_path)){
                    if(@chmod($temp_new_path, 0777)){
                        if (!create_folder_loop_xerte($full . "/", $temp_new_path)) return false;
                    }else{
                        receive_message($_SESSION['toolkits_logon_username'], "FILE_SYSTEM", "MAJOR", "Failed to set permissions on folder", "Failed to set correct rights on " . $temp_new_path);
                        return false;
                    }
                }else{
                    receive_message($_SESSION['toolkits_logon_username'], "FILE_SYSTEM", "CRITICIAL", "Failed to create folder", "Failed to create folder " . $temp_new_path);
                    return false;
                }
            }
        }else{
            $file_dest_path = $new_path . $f;
            if(@copy($full, $file_dest_path)){
                if(!@chmod($file_dest_path, 0777)){
                    receive_message($_SESSION['toolkits_logon_username'], "FILE_SYSTEM", "CRITICAL", "Failed to copy file", "Failed to set rights on file " . $full . " " . $file_dest_path);
                    return false;
                }
            }else{
                receive_message($_SESSION['toolkits_logon_username'], "FILE_SYSTEM", "MAJOR", "Failed to set rights on file", "Failed to copy file " . $full . " " . $file_dest_path);
                return false;
            }
        }
    }
    closedir($folder_name);

    /*
     * loop level is used to check for the recusion to make sure it has worked ok. A failure in this is not critical but is used in error reporting
     */

    return true;
}

/**
 * 
 * Function create folder loop
 * This function creates folders needed when duplicating a template
 * @param string $folder_name_id - the id of the new template
 * @param number $id_to_copy - the id of the old template
 * @param string $tutorial_id_from_post - The name of this tutorial type i.e Nottingham
 * @version 1.0
 * @author Patrick Lockley
 */

function duplicate_template_xerte($folder_name_id,$id_to_copy,$tutorial_id_from_post,$recipient_username=null,$source_username=null){

    global $dir_path, $new_path, $temp_dir_path, $temp_new_path, $xerte_toolkits_site;

    /*
     * Get username of original template (might be from a different user, if current user is co-author)
     */
    $username = $source_username !== null ? $source_username : get_template_creator_username($id_to_copy);
    $dir_path = $xerte_toolkits_site->users_file_area_full . $id_to_copy. "-" . $username . "-" . $tutorial_id_from_post . "/";
    x_check_path_traversal($dir_path, $xerte_toolkits_site->users_file_area_full, "Failed to check path traversal on folder " . $dir_path, "folder");
    /*
     * Get the id of the folder we are looking to copy into
     */
    $newusername = $recipient_username !== null ? $recipient_username : get_template_creator_username($folder_name_id);
    $new_path = $xerte_toolkits_site->users_file_area_full . $folder_name_id . "-" . $newusername . "-" . $tutorial_id_from_post . "/";
    x_check_path_traversal_newpath($new_path, $xerte_toolkits_site->users_file_area_full, "Failed to check path traversal on folder " . $new_path);

    if(@mkdir($new_path)){

        if(@chmod($new_path,0777)){

            if(create_folder_loop_xerte($dir_path, $new_path)){

                // Remove lockfile in new folder
                if(file_exists($new_path  . "lockfile.txt")){
                    if (!@unlink($new_path . "lockfile.txt")) return false;
                }

                // Remove oai-pmh consent flag if present from
                if (file_exists($new_path . "preview.xml"))
                {
                    if (!change_copied_xml($new_path . "preview.xml")) return false;
                }
                // Remove oai-pmh consent flag if present from
                if (file_exists($new_path . "data.xml"))
                {
                    if (!change_copied_xml($new_path . "data.xml")) return false;
                }

                return true;

            }else{

                return false;	

            }

        }else{

            receive_message($_SESSION['toolkits_logon_username'], "FILE_SYSTEM", "MAJOR", "Failed to set rights on parent folder for template", "Failed to set rights on parent folder " . $new_path);

            return false;


        }
    }else{

        receive_message($_SESSION['toolkits_logon_username'], "FILE_SYSTEM", "CRITICAL", "Failed to create parent folder for template", "Failed to create parent folder " . $new_path);

        return false;

    }

}

