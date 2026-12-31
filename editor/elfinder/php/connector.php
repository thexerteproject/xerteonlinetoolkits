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
 * Created by Tom Reijnders
 */

/**
 * Customized connector, uses session variables to set the root paths
 */

error_reporting(0); // Set E_ALL for debuging

//session_start();

require_once(dirname(__FILE__).DIRECTORY_SEPARATOR."../../../config.php");

if (!isset($_SESSION['toolkits_logon_id'])){
    header("location: ../../../index.php");
    exit(0);
}

if (empty($_REQUEST['uploadDir']) || empty($_REQUEST['uploadURL']))
{
    die("Invalid upload location");
}

// Get session data to set paths
global $rootpath;
$rootpath = x_clean_input($_REQUEST['uploadDir']);
$rooturl = x_clean_input($_REQUEST['uploadURL']);

function preventPathTraversal($name)
{
    global $rootpath;
    if (strpos(urldecode($name), '..') !== false) {
        return false;
    }
    x_check_path_traversal_newpath($rootpath . 'media/' . $name, $rootpath, "Invalid file name", "file");
    return true;
}


// Check uploadDir and check for path traversal
x_check_path_traversal($rootpath, $xerte_toolkits_site->users_file_area_full, "Invalid upload location", "folder");

// Check uploadURL
// First create a path from URL
$uploadURL = x_convert_user_area_url_to_path($rooturl);
x_check_path_traversal($uploadURL, $xerte_toolkits_site->users_file_area_full, "Invalid upload location", "folder");

//extra option to support alternative corpus file storage
$folder_space = 'media';
if (isset($_REQUEST['loc'])) {
    $folder_space = x_clean_input($_REQUEST['loc']);
    //ensure $file_location is always media or corpus
    if (!in_array($folder_space, ['media', 'RAG/corpus'], true)) {
        die("Invalid location");
    }
    if ($folder_space == 'RAG/corpus') {
        $path_parts = explode('/', $rootpath);
        end($path_parts);
        $lastElement = prev($path_parts);
        verify_LO_folder($lastElement, '/RAG/corpus');
    }
}

include_once dirname(__FILE__).DIRECTORY_SEPARATOR.'elFinderConnector.class.php';
include_once dirname(__FILE__).DIRECTORY_SEPARATOR.'elFinder.class.php';
include_once dirname(__FILE__).DIRECTORY_SEPARATOR.'elFinderVolumeDriver.class.php';
include_once dirname(__FILE__).DIRECTORY_SEPARATOR.'elFinderVolumeLocalFileSystem.class.php';
// Required for MySQL storage connector
// include_once dirname(__FILE__).DIRECTORY_SEPARATOR.'elFinderVolumeMySQL.class.php';
// Required for FTP connector support
// include_once dirname(__FILE__).DIRECTORY_SEPARATOR.'elFinderVolumeFTP.class.php';


/**
 * Simple function to demonstrate how to control file access using "accessControl" callback.
 * This method will disable accessing files/folders starting from '.' (dot)
 *
 * @param  string  $attr  attribute name (read|write|locked|hidden)
 * @param  string  $path  file path relative to volume root directory started with directory separator
 * @return bool|null
 **/
function access($attr, $path, $data, $volume) {
	return strpos(basename($path), '.') === 0       // if file/folder begins with '.' (dot)
		? !($attr == 'read' || $attr == 'write')    // set read+write to false, other (locked+hidden) set to true
		:  null;                                    // else elFinder decide it itself
}

function sanitizeName($cmd, $result, $args, $elfinder)
{
    if (!isset($result['added']))
    {
        return true;
    }
    $files = $result['added'];
    foreach ($files as $file) {
        $filename = str_replace(' ', '_' , $file['name']);
        if ($filename != $file['name']) {
            $arg = array('target' => $file['hash'], 'name' => $filename);
            $elfinder->exec('rename', $arg);
        }
    }

    return true;
}

function preventPathTraversal($name)
{
    global $rootpath;
    if (strpos(urldecode($name), '..') !== false) {
        return false;
    }
    x_check_path_traversal_newpath($rootpath . 'media/' . $name, $rootpath, "Invalid file name", "file");
    return true;
}

// Documentation for connector options:
// https://github.com/Studio-42/elFinder/wiki/Connector-configuration-options
$opts = array(
	// 'debug' => true,
    'bind' => array(
        'mkdir mkfile rename duplicate upload rm paste' => 'sanitizeName'
    ),
	'roots' => array(
		array(
			'driver'        => 'LocalFileSystem',   // driver for accessing file system (REQUIRED)
			'path'          => $rootpath . "/" . $folder_space,         // path to files (REQUIRED)
			'URL'           => $rooturl . "/" . $folder_space, // URL to files (REQUIRED)
			'accessControl' => 'access',             // disable and hide dot starting files (OPTIONAL)
            'tmbPath'       => $rootpath . "/" . $folder_space . "/.tmb",
            'tmbURL'        => $rooturl . "/" . $folder_space . "/.tmb",
            'tmbCrop'       => false,
            'uploadDeny' => array('text/x-php','application/x-php'),
            'disabled'      => array('archive', 'extract', 'forward', 'netmount', 'netunmount', 'zipdl'),
            'acceptedName' => 'preventPathTraversal',
            'attributes' => array(
                array( // hide readmes
                    'pattern' => '/(readme\.txt)|\.(html|php|php5|php.*|phtml|phar|inc|py|pl|sh)$/i',
                    'read'   => false,
                    'write'  => false,
                    'locked' => true,
                    'hidden' => true
                )
            )
		)
	)
);

// run elFinder
$connector = new elFinderConnector(new elFinder($opts));
$connector->run();

