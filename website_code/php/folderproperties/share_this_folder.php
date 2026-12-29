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
 * share this template, gives a new user rights to a template
 * modified for use on folders by Noud Liefrink
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */

require_once("../../../config.php");
require_once __DIR__ . '/../user_library.php';
require_once __DIR__ . '/../folder_status.php';
_load_language_file("/website_code/php/folderproperties/share_this_folder.inc");

try {
    // Add and role-change requests share the same validation and owner protection.
    $share = sharing_change('folder', $_POST, 'upsert');
    $recipient = $share['recipient'];
    $name = $share['group'] ? $recipient['group_name'] : $recipient['firstname'] . ' ' . $recipient['surname'] . ' (' . $recipient['username'] . ')';
    echo '<p>' . SHARING_THIS_FEEDBACK_SUCCESS . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . '.</p>';
} catch (InvalidArgumentException | RuntimeException $e) {
    http_response_code($e->getCode());
    echo '<p>' . SHARING_THIS_FEEDBACK_FAIL . '</p>';
}
