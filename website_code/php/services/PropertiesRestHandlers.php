<?php
/**
 * Properties REST route dispatcher and POST mutations.
 */

require_once dirname(__FILE__) . '/PropertiesRestService.php';
require_once dirname(__FILE__) . '/../template_status.php';
require_once dirname(__FILE__) . '/../user_library.php';

function properties_rest_route($method, $sub, array $params)
{
    global $xerte_toolkits_site;

    properties_rest_load_language_sets();

    $tid = properties_rest_template_id($params);

    try {
        switch ($sub) {
            case 'publish':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!has_rights_to_this_template($tid, $_SESSION['toolkits_logon_id']) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_publish_payload($tid));
                exit;

            case 'project':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!has_rights_to_this_template($tid, $_SESSION['toolkits_logon_id']) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                $change = isset($params['change']) && properties_rest_truthy($params['change']);
                $msgtype = isset($params['msgtype']) ? x_clean_input($params['msgtype']) : '';
                ApiResponse::success(properties_rest_project_payload($tid, $change, $msgtype));
                exit;

            case 'default-engine':
                properties_rest_post_default_engine($params);
                exit;

            case 'rename':
                properties_rest_post_rename($params);
                exit;

            case 'notes':
                properties_rest_notes_route($method, $params);
                exit;

            case 'peer':
                properties_rest_peer_route($method, $params);
                exit;

            case 'syndication':
                properties_rest_syndication_route($method, $params);
                exit;

            case 'rss':
                properties_rest_rss_route($method, $params);
                exit;

            case 'xml':
                properties_rest_xml_route($method, $params);
                exit;

            case 'screen-size':
                properties_rest_screen_size($params);
                exit;

            case 'media-quota':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!has_rights_to_this_template($tid, $_SESSION['toolkits_logon_id']) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_media_quota_payload($tid));
                exit;

            case 'delete-file':
                if ($method !== 'POST') {
                    ApiResponse::error(405, 'method_not_allowed', 'POST required');
                    exit;
                }
                properties_rest_delete_file($params);
                exit;

            case 'delete-unused-files':
                if ($method !== 'POST') {
                    ApiResponse::error(405, 'method_not_allowed', 'POST required');
                    exit;
                }
                properties_rest_delete_unused_files($params);
                exit;

            case 'access':
                properties_rest_access_route($method, $params);
                exit;

            case 'sharing-status':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!has_rights_to_this_template($tid, $_SESSION['toolkits_logon_id']) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_sharing_status_payload($tid));
                exit;

            case 'group-sharing-status':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!has_rights_to_this_template($tid, $_SESSION['toolkits_logon_id']) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_group_sharing_payload($tid));
                exit;

            case 'share-add':
                properties_rest_share_add($params);
                exit;

            case 'share-remove':
                properties_rest_share_remove($params);
                exit;

            case 'set-sharing-rights':
                properties_rest_set_sharing_rights($params);
                exit;

            case 'group-share-add':
                properties_rest_group_share_add($params);
                exit;

            case 'group-share-remove':
                properties_rest_group_share_remove($params);
                exit;

            case 'share-search':
                properties_rest_share_search($params);
                exit;

            case 'gift-search':
                properties_rest_gift_search($params);
                exit;

            case 'gift':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!has_rights_to_this_template($tid, $_SESSION['toolkits_logon_id']) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_gift_payload($tid));
                exit;

            case 'gift-action':
                properties_rest_gift_action($params);
                exit;

            case 'export':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_export_payload($tid));
                exit;

            case 'tsugi':
                if ($tid === null) {
                    ApiResponse::error(400, 'missing_template_id', 'template_id required');
                    exit;
                }
                if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
                    ApiResponse::error(403, 'forbidden', 'No access');
                    exit;
                }
                ApiResponse::success(properties_rest_tsugi_payload($tid, ''));
                exit;

            case 'lti-update':
                properties_rest_lti_update($params);
                exit;

            default:
                ApiResponse::error(404, 'unknown_properties_route', 'Unknown properties route: ' . $sub);
                exit;
        }
    } catch (Throwable $e) {
        ApiResponse::error(500, 'properties_error', $e->getMessage());
        exit;
    }
}

function properties_rest_post_default_engine(array $params)
{
    global $xerte_toolkits_site;
    if (!isset($params['template_id']) || !is_numeric($params['template_id'])) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    $template_id = (int) $params['template_id'];
    if (!is_user_creator_or_coauthor($template_id) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    $engine = isset($params['engine']) ? $params['engine'] : 'javascript';
    if ($engine !== 'flash' && $engine !== 'javascript') {
        $engine = 'javascript';
    }
    $row = db_query_one('SELECT td.extra_flags  FROM ' . $xerte_toolkits_site->database_table_prefix . 'templatedetails td WHERE td.template_id = ?', array($template_id));
    $extra_flags = explode(';', $row['extra_flags']);
    $data = array();
    foreach ($extra_flags as $flag) {
        if ($flag === '') {
            continue;
        }
        $bits = explode('=', $flag);
        if (count($bits) >= 2) {
            $data[$bits[0]] = $bits[1];
        }
    }
    $data['engine'] = $engine;
    $db_flags = http_build_query($data, '', ';');
    $db_flags = str_replace(' ', '_', $db_flags);
    $ok = db_query('UPDATE ' . $xerte_toolkits_site->database_table_prefix . 'templatedetails SET extra_flags = ? WHERE template_id = ?', array($db_flags, $template_id));
    if (!$ok) {
        ApiResponse::error(500, 'update_failed', 'Could not update engine');
        return;
    }
    $page = isset($params['page']) ? $params['page'] : 'properties';
    if ($page === 'properties') {
        ApiResponse::success(properties_rest_project_payload($template_id, true, 'engine'));
    } else {
        ApiResponse::success(properties_rest_publish_payload($template_id));
    }
}

function properties_rest_post_rename(array $params)
{
    global $xerte_toolkits_site;
    if (!isset($params['template_id']) || !isset($params['template_name'])) {
        ApiResponse::error(400, 'missing_params', 'template_id and template_name required');
        return;
    }
    $template_id = x_clean_input($params['template_id'], 'numeric');
    $template_name = x_clean_input($params['template_name']);
    if (!is_user_creator_or_coauthor($template_id) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $query = "update {$prefix}templatedetails SET template_name = ? WHERE template_id = ?";
    $params_u = array(str_replace(' ', '_', $template_name), $template_id);
    $ok = db_query($query, $params_u);
    $change = (bool) $ok;
    ApiResponse::success(array(
        'renamedTo' => $template_name,
        'project' => properties_rest_project_payload($template_id, $change, 'name'),
    ));
}

function properties_rest_notes_route($method, array $params)
{
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    if (!array_key_exists('notes', $params)) {
        if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
            ApiResponse::error(403, 'forbidden', 'No access');
            return;
        }
        ApiResponse::success(properties_rest_notes_payload($tid, false));
        return;
    }
    if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    $notes = $params['notes'];
    $prefix = $GLOBALS['xerte_toolkits_site']->database_table_prefix;
    $ok = db_query("update {$prefix}templaterights SET notes = ?  WHERE template_id = ?", array($notes, $tid));
    ApiResponse::success(properties_rest_notes_payload($tid, (bool) $ok));
}

function properties_rest_peer_route($method, array $params)
{
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    if (!array_key_exists('peer_status', $params)) {
        if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
            ApiResponse::error(403, 'forbidden', 'No access');
            return;
        }
        ApiResponse::success(properties_rest_peer_payload($tid, false));
        return;
    }
    if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    global $xerte_toolkits_site;
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $peeron = isset($params['peer_status']) ? $params['peer_status'] : 'off';
    if ($peeron === 'off') {
        db_query("DELETE FROM {$prefix}additional_sharing WHERE template_id= ? AND sharing_type = ?", array($tid, 'peer'));
    } else {
        $extra = isset($params['extra']) ? $params['extra'] : '';
        $query_response = db_query("select * from {$prefix}additional_sharing where sharing_type= ? AND template_id = ?", array('peer', $tid));
        if (is_array($query_response) && sizeof($query_response) === 1) {
            db_query("UPDATE {$prefix}additional_sharing set sharing_type='peer', extra= ? WHERE template_id = ?", array($extra, $tid));
        } else {
            db_query("INSERT INTO {$prefix}additional_sharing (template_id, sharing_type, extra) VALUES (?,?,?)", array($tid, 'peer', $extra));
        }
    }
    ApiResponse::success(properties_rest_peer_payload($tid, true));
}

function properties_rest_syndication_route($method, array $params)
{
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    if (!array_key_exists('synd', $params)) {
        if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
            ApiResponse::error(403, 'forbidden', 'No access');
            return;
        }
        if (template_access_settings($tid) === 'Public') {
            ApiResponse::success(properties_rest_syndication_payload($tid, false));
        } else {
            global $xerte_toolkits_site;
            ApiResponse::success(array(
                'panel' => 'syndication',
                'templateId' => $tid,
                'isPublic' => false,
                'notPublic' => true,
                'rssSyndicateUrl' => $xerte_toolkits_site->site_url . url_return('RSS_syndicate', null),
            ));
        }
        return;
    }
    if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    global $xerte_toolkits_site;
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $synd = properties_rest_truthy(isset($params['synd']) ? $params['synd'] : false) ? 'true' : 'false';
    $keywords = isset($params['keywords']) ? x_clean_input($params['keywords']) : '';
    $description = isset($params['description']) ? x_clean_input($params['description']) : '';
    $category_value = isset($params['category_value']) ? x_clean_input($params['category_value']) : '';
    $license_value = isset($params['license_value']) ? x_clean_input($params['license_value']) : '';

    $query_for_syndication_response = db_query("select syndication from {$prefix}templatesyndication where template_id=?", array($tid));
    if (sizeof($query_for_syndication_response) === 0) {
        db_query("INSERT into {$prefix}templatesyndication(template_id,syndication,keywords,description,category,license) VALUES (?,?,?,?,?,?)", array($tid, $synd, $keywords, $description, $category_value, $license_value));
    } else {
        db_query("UPDATE {$prefix}templatesyndication SET syndication = ?, keywords = ?, description = ?, category = ?, license = ? WHERE template_id=?", array($synd, $keywords, $description, $category_value, $license_value, $tid));
    }
    $sql = "update {$prefix}templatedetails set date_modified=? where template_id=?";
    db_query_one($sql, array(date('Y-m-d H:i:s'), $tid));

    if (template_access_settings($tid) === 'Public') {
        ApiResponse::success(properties_rest_syndication_payload($tid, true));
    } else {
        ApiResponse::success(array(
            'panel' => 'syndication',
            'templateId' => $tid,
            'isPublic' => false,
            'notPublic' => true,
            'rssSyndicateUrl' => $xerte_toolkits_site->site_url . url_return('RSS_syndicate', null),
        ));
    }
}

function properties_rest_rss_route($method, array $params)
{
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    if (!array_key_exists('rss', $params)) {
        if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
            ApiResponse::error(403, 'forbidden', 'No access');
            return;
        }
        if (template_access_settings($tid) === 'Public') {
            ApiResponse::success(properties_rest_rss_payload($tid, false));
        } else {
            ApiResponse::success(array('panel' => 'rss', 'templateId' => $tid, 'isPublic' => false, 'publicOnly' => true));
        }
        return;
    }
    if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    global $xerte_toolkits_site;
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $rss = properties_rest_truthy($params['rss']) ? 'true' : 'false';
    $export = properties_rest_truthy($params['export']) ? 'true' : 'false';
    $desc = isset($params['desc']) ? x_clean_input($params['desc']) : '';

    $rows = db_query("select rss from {$prefix}templatesyndication where template_id=?", array($tid));
    if (sizeof($rows) === 0) {
        db_query("Insert into {$prefix}templatesyndication (template_id,rss,export,description) VALUES (?,?,?,?)", array($tid, $rss, $export, $desc));
    } else {
        db_query("update {$prefix}templatesyndication set rss=?, export=?, description=? WHERE template_id = ?", array($rss, $export, $desc, $tid));
    }
    db_query_one("update {$prefix}templatedetails set date_modified=? where template_id=?", array(date('Y-m-d H:i:s'), $tid));

    if (template_access_settings($tid) === 'Public') {
        ApiResponse::success(properties_rest_rss_payload($tid, true));
    } else {
        ApiResponse::success(array('panel' => 'rss', 'templateId' => $tid, 'isPublic' => false, 'publicOnly' => true));
    }
}

function properties_rest_xml_route($method, array $params)
{
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    if (!array_key_exists('xml_status', $params)) {
        if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
            ApiResponse::error(403, 'forbidden', 'No access');
            return;
        }
        ApiResponse::success(properties_rest_xml_payload($tid, false));
        return;
    }
    if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    global $xerte_toolkits_site;
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $xml_status = isset($params['xml_status']) ? $params['xml_status'] : 'off';
    if ($xml_status === 'off') {
        db_query("delete from {$prefix}additional_sharing where template_id= ? AND sharing_type = ?", array($tid, 'xml'));
    } else {
        $address = isset($params['address']) ? $params['address'] : 'null';
        $query_response = db_query("select * from {$prefix}additional_sharing where sharing_type= ? AND template_id = ?", array('xml', $tid));
        if (sizeof($query_response) === 0) {
            $extra = ($address === 'null') ? '' : x_clean_input($address);
            db_query("INSERT INTO {$prefix}additional_sharing (template_id, sharing_type, extra) VALUES (?,?,?)", array($tid, 'xml', $extra));
        } else {
            $extra = x_clean_input($address);
            db_query("UPDATE {$prefix}additional_sharing SET extra = ? where template_id = ?", array($extra, $tid));
        }
    }
    ApiResponse::success(properties_rest_xml_payload($tid, true));
}

function properties_rest_screen_size(array $params)
{
    global $xerte_toolkits_site;
    require_once dirname(__FILE__) . '/../screen_size_library.php';
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $query_for_template_name = "select {$prefix}originaltemplatesdetails.template_name,"
        . "{$prefix}originaltemplatesdetails.template_framework from {$prefix}originaltemplatesdetails, {$prefix}templatedetails WHERE "
        . "{$prefix}templatedetails.template_type_id = {$prefix}originaltemplatesdetails.template_type_id AND template_id = ?";
    $row_name = db_query_one($query_for_template_name, array($tid));
    if ($row_name === false || $row_name === null) {
        ApiResponse::error(404, 'not_found', 'Template not found');
        return;
    }
    $size = get_template_screen_size($row_name['template_name'], $row_name['template_framework']);
    $parts = explode('~', $size);
    ApiResponse::success(array(
        'width' => isset($parts[0]) ? $parts[0] : '805',
        'height' => isset($parts[1]) ? $parts[1] : '635',
        'templateId' => $tid,
    ));
}

function properties_rest_delete_file(array $params)
{
    if (!isset($params['file'])) {
        ApiResponse::error(400, 'missing_file', 'file required');
        return;
    }
    properties_rest_delete_media_files($params, array($params['file']));
}

function properties_rest_delete_unused_files(array $params)
{
    if (!isset($params['data'])) {
        ApiResponse::error(400, 'missing_data', 'data required');
        return;
    }
    $decoded = is_string($params['data']) ? base64_decode($params['data'], true) : false;
    $data = $decoded !== false ? json_decode($decoded) : null;
    if (!is_array($data)) {
        ApiResponse::error(400, 'invalid_data', 'Invalid data');
        return;
    }
    properties_rest_delete_media_files($params, $data);
}

/** Authorize the project and validate the entire selection before deleting any media. */
function properties_rest_delete_media_files(array $params, array $files)
{
    global $xerte_toolkits_site;
    $id = isset($params['template_id']) ? $params['template_id'] : null;
    if ((!is_int($id) && !is_string($id)) || !ctype_digit((string) $id)
        || filter_var($id, FILTER_VALIDATE_INT, array('options' => array('min_range' => 1))) === false) {
        ApiResponse::error(400, 'invalid_template_id', 'Positive template_id required');
        return;
    }
    $template_id = (int) $id;
    if (empty($_SESSION['toolkits_logon_id'])
        || (!is_user_permitted('projectadmin') && !is_user_an_editor($template_id, $_SESSION['toolkits_logon_id']))) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }

    // The owner and template type determine the directory, never a client path or share placement.
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $project = db_query_one("SELECT ld.username, otd.template_name FROM {$prefix}templatedetails td "
        . "JOIN {$prefix}logindetails ld ON ld.login_id = td.creator_id "
        . "JOIN {$prefix}originaltemplatesdetails otd ON otd.template_type_id = td.template_type_id "
        . "WHERE td.template_id = ?", array($template_id));
    if (!$project) {
        ApiResponse::error(404, 'not_found', 'Project not found');
        return;
    }
    foreach (array($project['username'], $project['template_name']) as $component) {
        if (!is_string($component) || $component === '' || strpbrk($component, "/\\\0:") !== false) {
            ApiResponse::error(400, 'invalid_media_path', 'Invalid project media directory');
            return;
        }
    }
    $root = realpath($xerte_toolkits_site->users_file_area_full);
    if ($root === false) {
        ApiResponse::error(404, 'media_not_found', 'Project media directory not found');
        return;
    }
    $media_path = $root . DIRECTORY_SEPARATOR . $template_id . '-' . $project['username'] . '-'
        . $project['template_name'] . DIRECTORY_SEPARATOR . 'media';
    $media_root = realpath($media_path);
    // Refuse redirected project/media directories as well as symlinks within the selection.
    if ($media_root === false || !is_dir($media_root) || $media_root !== $media_path) {
        ApiResponse::error(400, 'invalid_media_path', 'Invalid project media directory');
        return;
    }
    $boundary = $media_root . DIRECTORY_SEPARATOR;
    $validated = array();
    foreach ($files as $encoded_file) {
        if (!is_string($encoded_file) || $encoded_file === '' || strpos($encoded_file, "\0") !== false) {
            ApiResponse::error(400, 'invalid_file', 'Invalid media file specified');
            return;
        }
        $file = str_replace('/', DIRECTORY_SEPARATOR, rawurldecode($encoded_file));
        if (strpos($file, "\0") !== false) {
            ApiResponse::error(400, 'invalid_file', 'Invalid media file specified');
            return;
        }
        $resolved = realpath($file);
        if ($resolved === false || $resolved !== $file || !is_file($resolved)
            || strpos($resolved, $boundary) !== 0) {
            ApiResponse::error(400, 'invalid_file', 'Invalid media file specified');
            return;
        }
        $validated[$resolved] = $resolved;
    }
    $deleted_count = 0;
    foreach ($validated as $file) {
        // Recheck after preflight rather than relying on PHP's cached path resolution.
        clearstatcache(true);
        if (realpath($file) !== $file || !is_file($file) || !@unlink($file)) {
            ApiResponse::error(500, 'delete_failed', 'Unable to delete all selected media files', array(
                'deleted' => false,
                'deletedCount' => $deleted_count,
                'requestedCount' => count($validated),
            ));
            return;
        }
        $deleted_count++;
    }
    ApiResponse::success(array('deleted' => true, 'deletedCount' => $deleted_count));
}

function properties_rest_access_route($method, array $params)
{
    $tid = properties_rest_template_id($params);
    if ($tid === null) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    if (!array_key_exists('access', $params)) {
        if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
            ApiResponse::error(403, 'forbidden', 'No access');
            return;
        }
        ApiResponse::success(properties_rest_access_payload($tid, false));
        return;
    }
    if (!is_user_creator_or_coauthor($tid) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    global $xerte_toolkits_site;
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $access = isset($params['access']) ? x_clean_input($params['access']) : 'Private';
    if (isset($params['server_string'])) {
        $access_to_whom = $access . '-' . x_clean_input($params['server_string']);
    } elseif (isset($params['password'])) {
        $access_to_whom = $access . '-' . $params['password'];
    } else {
        $access_to_whom = $access;
    }
    $ok = db_query("UPDATE {$prefix}templatedetails SET access_to_whom = ? WHERE template_id = ?", array($access_to_whom, $tid));
    if ($ok === false) {
        ApiResponse::error(500, 'update_failed', 'Update failed');
        return;
    }
    properties_rest_update_oai_access_from_change($prefix, $xerte_toolkits_site->users_file_area_full, $tid, $access);
    ApiResponse::success(properties_rest_access_payload($tid, true));
}

function properties_rest_share_add(array $params, $group_response = false)
{
    _load_language_file('/website_code/php/properties/share_this_template.inc');
    try {
        $share = sharing_change('project', $params, 'add');
    } catch (InvalidArgumentException | RuntimeException $e) {
        ApiResponse::error($e->getCode(), 'invalid_sharing_change', $e->getMessage());
        return;
    }
    if ($group_response) {
        ApiResponse::success(array('shared' => true));
    } else {
        $recipient = $share['recipient'];
        ApiResponse::success(array(
            'panel' => 'shareFeedback',
            'message' => SHARING_THIS_FEEDBACK_SUCCESS . ' ' . ($share['group'] ? $recipient['group_name'] : $recipient['firstname'] . ' ' . $recipient['surname']),
        ));
    }
}

function properties_rest_share_remove(array $params)
{
    global $xerte_toolkits_site;
    $template_id = sharing_positive_id(isset($params['template_id']) ? $params['template_id'] : null);
    $id = sharing_positive_id(isset($params['id']) ? $params['id'] : null);
    $flags = array(true, 'true', 1, '1', false, 'false', 0, '0');
    $group_value = array_key_exists('group', $params) ? $params['group'] : false;
    $self_value = array_key_exists('user_deleting_self', $params) ? $params['user_deleting_self'] : false;
    if ($template_id === null || $id === null || !in_array($group_value, $flags, true) || !in_array($self_value, $flags, true)) {
        ApiResponse::error(400, 'invalid_params', 'Valid project, recipient and removal flags required');
        return;
    }
    $group = properties_rest_truthy($group_value);
    $self = properties_rest_truthy($self_value);
    if (empty($_SESSION['toolkits_logon_id']) || ($self && ($group || (string) $id !== (string) $_SESSION['toolkits_logon_id']))) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    $prefix = $xerte_toolkits_site->database_table_prefix;
    try {
        $removed = sharing_transaction('project', $template_id, function ($db, $project) use ($template_id, $id, $group, $self, $prefix) {
            if (!$self && !is_user_permitted('projectadmin') && !is_user_creator_or_coauthor($template_id)) {
                throw new InvalidArgumentException('No access', 403);
            }
            $table = $prefix . ($group ? 'template_group_rights' : 'templaterights');
            $column = $group ? 'group_id' : 'user_id';
            $rights = sharing_query($db, "select role from $table where template_id=? and $column=?", array($template_id, $id))->fetchAll(PDO::FETCH_COLUMN);
            if ((!$group && (string) $project['creator_id'] === (string) $id) || in_array('creator', $rights, true)) {
                throw new InvalidArgumentException('Project ownership cannot be removed through sharing', 403);
            }
            if (!$rights) {
                if ($self) throw new InvalidArgumentException('No direct share to remove', 403);
                return false;
            }
            $delete = sharing_query($db, "delete from $table where template_id=? and $column=? and role!='creator'", array($template_id, $id));
            return $delete->rowCount() > 0;
        });
        ApiResponse::success(array('removed' => $removed));
    } catch (InvalidArgumentException | RuntimeException $e) {
        ApiResponse::error($e->getCode(), 'share_remove_failed', $e->getMessage());
    }
}

function properties_rest_set_sharing_rights(array $params)
{
    try {
        sharing_change('project', $params, 'update');
    } catch (InvalidArgumentException | RuntimeException $e) {
        ApiResponse::error($e->getCode(), 'invalid_sharing_change', $e->getMessage());
        return;
    }
    ApiResponse::success(array('updated' => true));
}

function properties_rest_group_share_add(array $params)
{
    // This route always targets a group; user/group IDs may overlap.
    if (array_key_exists('group', $params) && !in_array($params['group'], array(true, 'true', 1, '1'), true)) {
        ApiResponse::error(400, 'invalid_params', 'This route requires a group recipient');
        return;
    }
    $params['id'] = isset($params['group_id']) ? $params['group_id'] : null;
    $params['group'] = true;
    properties_rest_share_add($params, true);
}

function properties_rest_group_share_remove(array $params)
{
    if (array_key_exists('group', $params) && !in_array($params['group'], array(true, 'true', 1, '1'), true)) {
        ApiResponse::error(400, 'invalid_params', 'This route requires a group recipient');
        return;
    }
    $params['group'] = true;
    properties_rest_share_remove($params);
}

function properties_rest_share_search(array $params)
{
    global $xerte_toolkits_site;
    _load_language_file('/website_code/php/properties/name_select_template.inc');
    $prefix = $xerte_toolkits_site->database_table_prefix;
    if (!isset($params['template_id']) || !isset($params['search_string'])) {
        ApiResponse::error(400, 'missing_params', 'template_id and search_string required');
        return;
    }
    $tutorial_id = (int) $params['template_id'];
    $search = $params['search_string'];
    if (!is_user_creator_or_coauthor($tutorial_id) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    $groups = db_query("SELECT group_id, group_name from {$prefix}user_groups WHERE group_name like ? AND group_id NOT IN ( SELECT group_id from {$prefix}template_group_rights where template_id = ? ) ORDER BY group_name ASC", array('%' . $search . '%', $tutorial_id));
    $names = db_query("select login_id, firstname, surname, username from {$prefix}logindetails WHERE "
        . "((firstname like ?) or (surname like ?) or (username like ?)) AND disabled=0 AND login_id NOT IN ( SELECT user_id from {$prefix}templaterights where template_id = ? ) ORDER BY firstname ASC", array("$search%", "$search%", "$search%", $tutorial_id));

    $out_groups = array();
    foreach ($groups as $row) {
        $out_groups[] = array('groupId' => $row['group_id'], 'name' => $row['group_name']);
    }
    $out_users = array();
    foreach ($names as $row) {
        $out_users[] = array(
            'loginId' => $row['login_id'],
            'firstname' => $row['firstname'],
            'surname' => $row['surname'],
            'username' => $row['username'],
        );
    }
    ApiResponse::success(array('groups' => $out_groups, 'users' => $out_users, 'empty' => (sizeof($out_groups) === 0 && sizeof($out_users) === 0)));
}

function properties_rest_gift_search(array $params)
{
    global $xerte_toolkits_site;
    _load_language_file('/website_code/php/properties/name_select_gift_template.inc');
    $prefix = $xerte_toolkits_site->database_table_prefix;
    if (!isset($params['template_id']) || !isset($params['search_string'])) {
        ApiResponse::error(400, 'missing_params', 'template_id and search_string required');
        return;
    }
    $tutorial_id = (int) $params['template_id'];
    $search = $params['search_string'];
    if (!is_user_creator_or_coauthor($tutorial_id) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    $rows = db_query(
        "SELECT login_id, firstname, surname, username from {$prefix}logindetails WHERE "
        . '((firstname like ? ) or (surname like ?) or (username like ?) ) '
        . "AND disabled=0 AND login_id not in( SELECT creator_id from {$prefix}templatedetails where template_id= ? ) ORDER BY firstname ASC",
        array("$search%", "$search%", "$search%", $tutorial_id)
    );
    $users = array();
    foreach ($rows as $row) {
        $users[] = array(
            'loginId' => $row['login_id'],
            'firstname' => $row['firstname'],
            'surname' => $row['surname'],
            'username' => $row['username'],
        );
    }
    ApiResponse::success(array('users' => $users));
}

function properties_rest_gift_action(array $params)
{
    global $xerte_toolkits_site;
    require_once __DIR__ . '/../template_library.php';
    require_once $xerte_toolkits_site->root_file_path . $xerte_toolkits_site->module_path . 'xerte/duplicate_template.php';
    require_once $xerte_toolkits_site->root_file_path . $xerte_toolkits_site->module_path . 'site/duplicate_template.php';
    require_once $xerte_toolkits_site->root_file_path . $xerte_toolkits_site->module_path . 'decision/duplicate_template.php';
    _load_language_file('/website_code/php/properties/gift_this_template.inc');
    try {
        $action = isset($params['action']) ? $params['action'] : null;
        $recipient = project_gift(isset($params['tutorial_id']) ? $params['tutorial_id'] : null,
            isset($params['user_id']) ? $params['user_id'] : null, $action);
        ApiResponse::success(array(
            'action' => $action === 'give' ? 'give' : 'copy',
            'message' => GIFT_RESPONSE_SUCCESS . ' ' . $recipient['firstname'] . ' ' . $recipient['surname'] . ' (' . $recipient['username'] . ')',
        ));
    } catch (InvalidArgumentException | RuntimeException $e) {
        ApiResponse::error($e->getCode(), 'gift_failed', $e->getMessage());
    }
}

function properties_rest_lti_update(array $params)
{
    _load_language_file('/website_code/php/properties/properties_library.inc');
    if (!isset($params['template_id'])) {
        ApiResponse::error(400, 'missing_template_id', 'template_id required');
        return;
    }
    $template_id = x_clean_input($params['template_id'], 'numeric');
    if (!is_user_creator_or_coauthor($template_id) && !is_user_permitted('projectadmin')) {
        ApiResponse::error(403, 'forbidden', 'No access');
        return;
    }
    // The REST panel calls this tsugi_privateonly; the legacy updater uses tsugi_useprivateonly.
    if (isset($params['tsugi_privateonly']) && !isset($params['tsugi_useprivateonly'])) {
        $params['tsugi_useprivateonly'] = $params['tsugi_privateonly'];
    }
    foreach ($params as $k => $v) {
        // JSON booleans must match the form values expected by the legacy updater.
        if (is_bool($v)) {
            $v = $v ? 'true' : 'false';
        }
        $_POST[$k] = $v;
        $_REQUEST[$k] = $v;
    }
    $buffer_level = ob_get_level();
    ob_start();
    try {
        include dirname(__FILE__) . '/../properties/lti_update.php';
    } finally {
        while (ob_get_level() > $buffer_level) {
            ob_end_clean();
        }
    }
    ApiResponse::success(properties_rest_tsugi_payload((int) $template_id, PROPERTIES_LIBRARY_TSUGI_UPDATED));
}
