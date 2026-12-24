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
 * Created by PhpStorm.
 * User: tom
 * Date: 10-5-14
 * Time: 12:24
 */

require_once (__DIR__ . "/../../website_code/php/xmlInspector.php");
require_once (__DIR__ . "/../../website_code/php/themes_library.php");
require_once (__DIR__ . "/../../website_code/php/editor_support_library.php");


function addSessionData($url) {
    if ( ini_get('session.use_cookies') != '0' ) return $url;
    if ( stripos($url, '&'.session_name().'=') > 0 ||
            stripos($url, '?'.session_name().'=') > 0 ) return $url;
    $session_id = session_id();

    // Don't add more than once...
    $parameter = session_name().'=';
    if ( strpos($url, $parameter) !== false ) return $url;

    $url = add_url_parms($url, session_name(), $session_id);
    return $url;
}

function getSessionData() {
    if ( ini_get('session.use_cookies') != '0' ) return "";
    $session_id = session_id();
    return session_name().'=' . $session_id;
}

function add_url_parms($url, $key, $val) {
    $url .= strpos($url,'?') === false ? '?' : '&';
    $url .= urlencode($key) . '=' . urlencode($val);
    return $url;
}

/**
 *
 * Function output_editor_code
 * This function outputs the xerte editor code
 * @param array $row_edit - the mysql query for this folder
 * @param number $xerte_toolkits_site - a number to make sure that we enter and leave each folder correctly
 * @param bool $read_status - a read only flag for this template
 * @param number $version_control - a setting to handle the delettion of lock files when the window is closed
 * @version 1.0
 * @author Patrick Lockley
 */

function output_editor_code($row_edit, $xerte_toolkits_site, $read_status, $version_control){

    require_once("config.php");
    require_once("website_code/php/language_library.php");
    require_once("website_code/php/user_library.php");

    _load_language_file("/modules/xerte/edit.inc");

    _debug("Loading editor page");

    $row_username = db_query_one("select username from {$xerte_toolkits_site->database_table_prefix}logindetails where login_id=?" , array($row_edit['user_id']));

    if(empty($row_username)) {
        die("Invalid user id ?");
    }

    /**
     * create the preview xml used for editing
     */

	$preview_filename = "preview.xml";

    $rlo_path = $xerte_toolkits_site->users_file_area_full . $row_edit['template_id'] . "-" . $row_username['username'] . "-" . $row_edit['template_name'];
    $media_path = $rlo_path . "/media/";
    $preview = $rlo_path . "/preview.xml";
    $data    = $rlo_path . "/data.xml";

    if(!file_exists($preview) && file_exists($data)){
        copy($data, $preview);
        chmod($preview, 0777);
    }

    $previewxmlurl = $xerte_toolkits_site->users_file_area_short . $row_edit['template_id'] . "-" . $row_username['username'] . "-" . $row_edit['template_name'] . "/" . $preview_filename;
    $data_url = $xerte_toolkits_site->users_file_area_short . $row_edit['template_id'] . "-" . $row_username['username'] . "-" . $row_edit['template_name'] . "/data.xml";
    $rlo_url = $xerte_toolkits_site->site_url .  $xerte_toolkits_site->users_file_area_short . $row_edit['template_id'] . "-" . $row_username['username'] . "-" . $row_edit['template_name'];

    $xml = new XerteXMLInspector();
    $xml->loadTemplateXML($preview);
    $theme = x_clean_input($xml->getTheme());

    // Derived templates
    $xwd_url = "modules/" . $row_edit['template_framework'] . "/templates/" . $row_edit['template_name'] . "/";
    $xwd_path = $xerte_toolkits_site->root_file_path . "/modules/" . $row_edit['template_framework'] . "/templates/" . $row_edit['template_name'] . "/";

    if (file_exists($xwd_path . "wizards/" . $_SESSION['toolkits_language'] . "/data.xwd" ))
    {
        $xwd_file_url = $xwd_url . "wizards/" . $_SESSION['toolkits_language'] . "/data.xwd";
    }
    else if (file_exists($xwd_path . "wizards/en-GB/data.xwd" ))
    {
        $xwd_file_url = $xwd_url . "wizards/en-GB/data.xwd";
    }
    else {
        $xwd_url = "modules/" . $row_edit['template_framework'] . "/parent_templates/" . $row_edit['parent_template'] . "/";
        $xwd_path = $xerte_toolkits_site->root_file_path . "/modules/" . $row_edit['template_framework'] . "/parent_templates/" . $row_edit['parent_template'] . "/";

        if (file_exists($xwd_path . "wizards/" . $_SESSION['toolkits_language'] . "/data.xwd")) {
            $xwd_file_url = $xwd_url . "wizards/" . $_SESSION['toolkits_language'] . "/data.xwd";
        } else if (file_exists($xwd_path . "wizards/en-GB/data.xwd")) {
            $xwd_file_url = $xwd_url . "wizards/en-GB/data.xwd";
        } else if (file_exists($xwd_path . "data.xwd")) {
            $xwd_file_url = $xwd_url . "data.xwd";
        }
    }
    $xwd_file_url = $xwd_url . "wizards/getXwd.php";

    $module_url = "modules/" . $row_edit['template_framework'] . "/";

    $jqgridlangfile = "editor/js/vendor/jqgrid/js/i18n/grid.locale-en.js";

    $jqgridlangcode = strtolower($_SESSION['toolkits_language']);
    if (file_exists($xerte_toolkits_site->root_file_path . "editor/js/vendor/jqgrid/js/i18n/grid.locale-" . $jqgridlangcode . ".js"))
    {
        $jqgridlangfile = "editor/js/vendor/jqgrid/js/i18n/grid.locale-" . $jqgridlangcode . ".js";
    }
    else
    {
        $jqgridlangcode = substr($jqgridlangcode,0,2);
        if (file_exists($xerte_toolkits_site->root_file_path . "editor/js/vendor/jqgrid/js/i18n/grid.locale-" . $jqgridlangcode . ".js"))
        {
            $jqgridlangfile = "editor/js/vendor/jqgrid/js/i18n/grid.locale-" . $jqgridlangcode . ".js";
        }
    }

    /**
     * Get sublist of pages (if any)
     */

    $template_sub_pages = get_template_pagelist($row_edit['template_id']);
    $simple_mode = count($template_sub_pages) != 0;
    $simple_lo_page = get_template_simple_lo_page($row_edit['template_id']);
    $disable_advanced = get_template_disable_advanced($row_edit['template_id']);

    /**
     * build an array of available themes for this template
     */
    $ThemeList = get_themes_list($row_edit['parent_template']);

    /**
     * Build CategoryList with hierarchy
     */
    $sql = "select category_id, category_name, parent_id from {$xerte_toolkits_site->database_table_prefix}syndicationcategories";
    $categories = db_query($sql);
    $lookup = array();
    foreach ($categories as $node){
        $node['children'] = array();
        $lookup = $lookup + array($node['category_id'] => $node);
    }
    foreach ($lookup as $node){
        if ($node['parent_id'] != null && $node['parent_id'] != 0){
            $lookup[$node['parent_id']]['children'][] = $node;
        }
    }

    $parsed_categories = array();
    foreach ($lookup as $value){
        //find all tree origins
        if ($value['parent_id'] == null || $value['parent_id'] == 0) {
            //add node and all its children recursively
            $node = array('name' => $value['category_name'], 'value' => $value['category_name'], 'children' => get_children($value['category_id'], $lookup, 'category_name', 'category_id'));
            $parsed_categories[] = $node;
        }
    }

    /**
     * Build EducationList
     */
    $sql = "select educationlevel_id, educationlevel_name, parent_id from {$xerte_toolkits_site->database_table_prefix}educationlevel order by parent_id asc";
    $educationlevels = db_query($sql);

    $lookup = array();
    foreach ($educationlevels as $node){
        $node['children'] = array();
        $lookup = $lookup + [$node['educationlevel_id'] => $node];
    }
    foreach ($lookup as $node){
        if ($node['parent_id'] != null && $node['parent_id'] != 0){
            $lookup[$node['parent_id']]['children'][] = $node;
        }
    }

    $parsed_educationlevels = array();
    foreach ($lookup as $value){
        //find all tree origins
        if ($value['parent_id'] == null || $value['parent_id'] == 0) {
            //add node and all its children recursively
            $node = ['name' => $value['educationlevel_name'], 'value' => $value['educationlevel_name'], 'children' => get_children($value['educationlevel_id'], $lookup, 'educationlevel_name', 'educationlevel_id')];
            $parsed_educationlevels[] = $node;
        }
    }



    /**
     * Build Grouping List
     */
    $sql = "select * from `{$xerte_toolkits_site->database_table_prefix}grouping` order by grouping_name asc";
    $grouping = db_query($sql);

    /**
     * Build Course List
     */
    $sql = "select * from {$xerte_toolkits_site->database_table_prefix}course order by course_name asc";
    $course = db_query($sql);


    /**
     * sort of the screen sizes required for the preview window
     */

    $temp = explode("~",get_template_screen_size($row_edit['template_name'],$row_edit['template_framework']));

    $version = getVersion();

    $editor_root = $xerte_toolkits_site->root_file_path;
    $editor_js_mtime = function ($relativePath) use ($editor_root, $version) {
        $path = $editor_root . str_replace('/', DIRECTORY_SEPARATOR, $relativePath);
        return file_exists($path) ? filemtime($path) : $version;
    };
    $mtime_toolbox_js = $editor_js_mtime('editor/js/toolbox.js');
    $mtime_language_js = $editor_js_mtime('editor/js/language.js');
    $mtime_tree_js = $editor_js_mtime('editor/js/tree.js');
    $mtime_layout_js = $editor_js_mtime('editor/js/layout.js');
    $mtime_syncPoint_js = $editor_js_mtime('editor/js/syncPointPicker.js');
    $mtime_complex_css = $editor_js_mtime('editor/css/complex.css');
    $oai_pmh = file_exists($xerte_toolkits_site->root_file_path . "oai-pmh/oai_config.php");
    $user_roles = getRolesFromUser($_SESSION['toolkits_logon_id']);
    if ($_SESSION['toolkits_logon_id'] === "site_administrator")
    {
        $user_roles = array("super");
    }

    $body_class = "";
    if ($xerte_toolkits_site->rights == 'elevated')
    {
        $body_class = ' class="elevated"';
    }

    $upload_url = $xerte_toolkits_site->site_url .
            (isset($_SESSION['lti_enabled']) && $_SESSION['lti_enabled'] && function_exists('addSessionData')
                    ? addSessionData("editor/upload.php") . "&tsugisession=0" : "editor/upload.php");
    $preview_url = $xerte_toolkits_site->site_url .
            (
            isset($_SESSION['lti_enabled']) && $_SESSION['lti_enabled'] && function_exists('addSessionData')
                    ? addSessionData("preview.php") . "&tsugisession=0&"
                    : "preview.php?"
            ) .
            "template_id=";
    if (isset($_SESSION['lti_enabled']) && $_SESSION['lti_enabled']) {
        $lti_session = getSessionData() . "&tsugisession=0";
    } else {
        $lti_session = "";
    }
    $base_ai_options = get_ai_base_settings_options();
    $base_ai_defaults = get_ai_base_settings_defaults();

    $vendors = get_vendor_settings();
    $corpus_upload_types = array();
    if (array_key_exists('ai', $vendors )){
        foreach ($vendors['ai'] as $vendor){
            foreach ($vendor->sub_options as $option_name=>$value){
                if ($value) {
                    $option_exploded = explode(" ", $option_name);
                    if ($option_exploded[1] == 'uploads' && !in_array($option_exploded[0], $corpus_upload_types)) {
                        $corpus_upload_types[] = $option_exploded[0];
                    }
                }
            }
        }
    }

    _debug("Starting editor page");
?>
<!DOCTYPE html>
<html lang="<?php echo $_SESSION['toolkits_language'];?>">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Xerte Online Toolkits Editor</title>
    
		<link rel="icon" href="favicon_edit.ico" type="image/x-icon">
		<link rel="shortcut icon" href="favicon_edit.ico" type="image/x-icon">

    <link rel="stylesheet" href="editor/css/jquery-ui.css?version=<?php echo $version;?>">
    <link rel="stylesheet" href="editor/js/vendor/themes/default/style.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="website_code/styles/xerte_buttons.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="editor/css/complex.css?version=<?php echo $version;?>&m=<?php echo $mtime_complex_css;?>" />
    <link rel="stylesheet" type="text/css" href="modules/common/mediaelement/mediaelementplayer.min.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="modules/common/mediaelement/mediaelementplayer-legacy.min.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="modules/common/mediaelement/xerte-player.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="editor/css/fonts.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="modules/common/js/featherlight/featherlight.min.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="editor/js/vendor/imgareaselect/imgareaselect-default.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="editor/js/vendor/jqgrid/css/ui.jqgrid.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="editor/js/vendor/ckeditor/plugins/codemirror/css/codemirror.min.css?version=<?php echo $version;?>" />
	<link rel="stylesheet" type="text/css" href="editor/js/vendor/pannellum/pannellum.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" type="text/css" href="editor/js/vendor/iconpicker/iconpicker-1.5.0.css?version=<?php echo $version;?>" />
    <link rel="stylesheet" href="editor/js/vendor/treeselect/treeselectjs.css" />
    <!--link href='https://fonts.googleapis.com/css?family=Open+Sans' rel='stylesheet' type='text/css'-->
    <?php
    if (file_exists($xerte_toolkits_site->root_file_path . "branding/branding.css"))
    {
        ?>
        <link href='branding/branding.css' rel='stylesheet' type='text/css'>
        <?php
    }
    else {
        ?>
        <?php
    }
    ?>

    <script src="website_code/scripts/template_management.js?version=<?php echo $version;?>"></script>
    <!--[if lte IE 7]>
    <style type="text/css"> body { font-size: 85%; } </style>
    <![endif]-->

</head>
<body <?php echo $body_class; ?> >
<img id="loader" src="editor/img/loading16.gif" />
<div class="hide ui-layout-west">

    <div class="header"></div>

    <div class="content"></div>

    <div class="footer"></div>

</div>

<div class="hide ui-layout-east">

    <div class="header"><div id="optional_title">Optional parameters</div></div>

    <div id="optionalParams" class="content">
        <p>...</p>
    </div>

	<div class="footer"></div>
</div>


<div class="hide ui-layout-north">
    <div class="content" id="#header_images">
        <?php
        if (file_exists($xerte_toolkits_site->root_file_path . "branding/logo_left.png"))
        {
            echo "<img src=\"branding/logo_left.png\" style=\"float:left\" />";
        }
        else {
            echo "<img src=\"website_code/images/logo.png\" style=\"float:left\" />";
        }
        if (file_exists($xerte_toolkits_site->root_file_path . "branding/logo_right.png"))
        {
            echo "<img src=\"branding/logo_right.png\" style=\"float:right\" />";
        }
        else {
            echo "<img src=\"website_code/images/apereoLogo.png\" style=\"float:right\" />";
        }
        ?>
    </div>
</div>


<div class="hide ui-layout-south">
    <div class="header">Options</div>
    <div class="content"></div>
</div>


    <div id="mainContent" class="hide ui-layout-center pane pane-center ui-layout-pane ui-layout-pane-center">
        <div class="header"></div>
        <div id="content" class="content">
            <div id="mainPanel"></div>
            <div id="subPanels">
                <div id="languagePanel" style="display:none">
                    <hr>
                </div>
                <div id="insert_subnodes">

                </div>
                <div class="nodeInfo" id="info">

                </div>
            </div>
        </div>
        <div id="main_footer" class="footer">
            <div id="checkbox_outer"><table><tr><td id="checkbox_holder"></td></tr></table></div>
        </div>
    </div>

<div id="shadow" class="dark" class="hide"></div>
<div id="insert_menu" class="hide"></div>

<!-- <script src="//ajax.googleapis.com/ajax/libs/jquery/1.11.3/jquery.min.js"></script> -->
<!--script src="//ajax.googleapis.com/ajax/libs/jquery/1.9.1/jquery.min.js"></script>
<script>window.jQuery || document.write('<script src="editor/js/vendor/jquery-1.9.1.min.js"><\/script>')</script-->
<script src="editor/js/vendor/jquery-1.9.1.min.js"></script>
<script type="text/javascript" src="editor/js/vendor/jquery.ui-1.10.4.js"></script>
<script type="text/javascript" src="editor/js/vendor/jquery.layout-1.3.0-rc30.79.min.js"></script>
<script type="text/javascript" src="editor/js/vendor/jquery.ui.touch-punch.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/modernizr-latest.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/jstree.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor5/xerte-editor.bundle.js?version=<?php echo $version;?>&amp;build=<?php echo filemtime(__DIR__ . '/../../editor/js/vendor/ckeditor5/xerte-editor.bundle.js'); ?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor5/xerte-ckeditor5.js?version=<?php echo $version;?>&amp;build=<?php echo filemtime(__DIR__ . '/../../editor/js/vendor/ckeditor5/xerte-editor.bundle.js'); ?>"></script>
<script type="text/javascript" src="editor/js/vendor/jscolor.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/xml2json.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="modules/common/js/featherlight/featherlight.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/imgareaselect/jquery.imgareaselect.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/fabric.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/jqgrid/js/jquery-migrate-1.2.1.js"></script>
<script type="text/javascript" src="<?php echo $jqgridlangfile; ?>"></script>
<script type="text/javascript" src="editor/js/vendor/jqgrid/js/jquery.jqGrid.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/jsep.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/pannellum/pannellum.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/iconpicker/iconpicker-1.5.0.js?version=<?php echo $version;?>"></script>
<script type="module" src="editor/js/vendor/treeselect/treeselectjs.mjs.js"></script>

<!-- load exactly the same codemirror scripts as needed by ckeditor -->
<script type="text/javascript" src="editor/js/vendor/ckeditor/plugins/codemirror/js/codemirror.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor/plugins/codemirror/js/codemirror.addons.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor/plugins/codemirror/js/codemirror.mode.htmlmixed.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor/plugins/codemirror/js/codemirror.mode.javascript.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor/plugins/codemirror/js/beautify.min.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/vendor/ckeditor/plugins/codemirror/js/codemirror.addons.search.min.js?version=<?php echo $version;?>"></script>

<!-- load js ai master file -->
<script type="text/javascript" src="modules/xerte/parent_templates/Nottingham/common/js/ai-master.js"></script>
<!-- Load latest font awesome after ckeditor, other wise the latest fontawesome is overruled by the fontawsome plugin of ckeditor -->
<link rel="stylesheet" type="text/css" href="modules/common/fontawesome-6.6.0/css/all.min.css">
<link rel="stylesheet" type="text/css" href="modules/common/fontawesome-6.6.0/css/v4-shims.min.css">
<link rel="stylesheet" type="text/css" href="modules/common/fontawesome-6.6.0/css/v5-font-face.min.css">

<script>
    <?php
    echo "var previewxmlurl=\"" . $previewxmlurl . "\";\n";
    echo "var dataxmlurl=\"" . $data_url . "\";\n";
    echo "var mediavariable=\"" . $media_path . "\";\n";
    echo "var rlourlvariable=\"" . $rlo_url . "/\";\n";
    echo "var rlopathvariable=\"" . $rlo_path . "/\";\n";
    echo "var languagecodevariable=\""  . $_SESSION['toolkits_language'] . "\";\n";
    echo "var editorlanguagefile=\"" . getWizardfile($_SESSION['toolkits_language']) . "\";\n";
    echo "var originalpathvariable=\"" . $xwd_url . "\";\n";
    echo "var xwd_file_url=\"" . $xwd_file_url . "\";\n";
    echo "var wizard_xwd_use_rest_api=true;\n";
    echo "var moduleurlvariable=\"" . $module_url . "\";\n";
    echo "var template_id=\"" . $row_edit['template_id'] . "\";\n";
    echo "var template_height=\"" . $temp[1] . "\";\n";
    echo "var template_width=\"" . $temp[0] . "\";\n";
    echo "var read_and_write=\"" . $read_status . "\";\n";
    echo "var savepath=\"" . $xerte_toolkits_site->flash_save_path . "\";\n";
    echo "var upload_path=\"" . $xerte_toolkits_site->flash_upload_path . "\";\n";
    echo "var preview_path=\"" . $xerte_toolkits_site->flash_preview_check_path . "\";\n";
    echo "var site_url=\"" . $xerte_toolkits_site->site_url . "\";\n";
    echo "var rest_api_url=\"" . $xerte_toolkits_site->site_url . "website_code/api/v1/index.php\";\n";
    echo "var simple_mode=" . ($simple_mode ? "true" : "false") . ";\n";
    echo "var template_sub_pages=" . json_encode($template_sub_pages) . ";\n";
    echo "var simple_lo_page=" . ($simple_lo_page ? "true" : "false") . ";\n";
    echo "var disable_advanced=" . ($disable_advanced ? "true" : "false") . ";\n";
    echo "var category_list=" . json_encode($parsed_categories) . ";\n";
    echo "var educationlevel_list=" . json_encode($parsed_educationlevels) . ";\n";
    echo "var grouping_list=" . json_encode($grouping) . ";\n";
    echo "var course_list=" . json_encode($course) . ";\n";
    // Some upgrade.php in teh past prevented the course_freetext_enabled column to be set correctly in the sitedetails table
    // If not present, set to true
    if (!isset($xerte_toolkits_site->course_freetext_enabled))
    {
        echo "var course_freetext_enabled=true;\n";
    }
    else {
        echo "var course_freetext_enabled=" . ($xerte_toolkits_site->course_freetext_enabled == 'true' ? 'true' : 'false') . ";\n";
    }
    echo "var templateframework=\"" . $row_edit['template_framework'] . "\";\n";
    echo "var oai_pmh_available=" . ($oai_pmh ? "true" : "false") . ";\n";
    echo "var roles=" . json_encode($user_roles) . ";\n";
    echo "var theme=\"" . $theme . "\";\n";
    echo "var theme_list_encoded='" . base64_encode(json_encode($ThemeList)) . "';\n";
    echo "var theme_list=JSON.parse(atob(theme_list_encoded));\n";
    echo "var upload_url=\"" . $upload_url . "\";\n";
    echo "var preview_url=\"" . $preview_url . "\";\n";
    echo "var lti_session=\"" . $lti_session . "\";\n";
    echo "var vendor_options=" . json_encode($vendors) . ";\n";
    echo "var base_ai_options=" . json_encode($base_ai_options) . ";\n";
    echo "var base_ai_defaults=" . json_encode($base_ai_defaults) . ";\n";
    echo "var corpus_upload_types=" . json_encode($corpus_upload_types) . ";\n";
    echo "var management_helper_table=" . json_encode($xerte_toolkits_site->management_helper_table) . ";\n";

    // Pass user preferences to JavaScript (similar to index.php)
    require_once("library/Xerte/Authentication/Factory.php");
    $authmech = Xerte_Authentication_Factory::create($xerte_toolkits_site->authentication_method);

    $user_preferences_json = "{}";
    $user_has_preferences = "false";

    if (isset($_SESSION['toolkits_preferences']) && is_array($_SESSION['toolkits_preferences'])) {
        $user_preferences_json = json_encode($_SESSION['toolkits_preferences']);
        if ($authmech->hasUserPreferences()) {
            $user_has_preferences = "true";
        }
    } else {
        if (isset($authmech) && $authmech->hasUserPreferences()) {
            $user_has_preferences = "true";
        }
    }

    echo "var user_preferences = {$user_preferences_json};\n";
    echo "var user_has_preferences = {$user_has_preferences};\n";
    echo "console.log('Editor: user_preferences loaded:', user_preferences);\n";
    echo "console.log('Editor: user_has_preferences =', user_has_preferences);\n";
    ?>

    function bunload(){
        path = "<?PHP echo $row_edit['template_id'] . "-" . $row_username['username'] . "-" . $row_edit['template_name'] . "/";?>";

        if (lti_session !== ""){
            edit_window_close_lti(path);
        }else if(typeof window_reference==="undefined"){

            window.opener.edit_window_close(path);

        }else{

            window_reference.edit_window_close(path);

        }

    }

    let TreeSelect;
    (async()=>{
        const { Treeselect } = await import(site_url + "editor/js/vendor/treeselect/treeselectjs.mjs.js");
        TreeSelect = Treeselect;
    })();

</script>
<script type="text/javascript" src="editor/js/data.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/application.js?version=<?php echo $version;?>"></script>
<script type="text/javascript" src="editor/js/toolbox.js?version=<?php echo $version;?>&m=<?php echo $mtime_toolbox_js;?>"></script>
<script type="text/javascript" src="editor/js/language.js?version=<?php echo $version;?>&m=<?php echo $mtime_language_js;?>"></script>
<script type="text/javascript" src="editor/js/layout.js?version=<?php echo $version;?>&m=<?php echo $mtime_layout_js;?>"></script>
<script type="text/javascript" src="editor/js/tree.js?version=<?php echo $version;?>&m=<?php echo $mtime_tree_js;?>"></script>
<script type="text/javascript" src="editor/js/syncPointPicker.js?version=<?php echo $version;?>&m=<?php echo $mtime_syncPoint_js;?>"></script>
</body>
</html>

<?php
}
_debug("Sent editor page");

