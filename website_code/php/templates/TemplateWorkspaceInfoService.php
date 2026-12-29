<?php
/**
 * Workspace project panel data for a template (JSON, no HTML fragments).
 */

require_once dirname(__FILE__) . "/../../../config.php";

require_once dirname(__FILE__) . "/../user_library.php";
require_once dirname(__FILE__) . "/../template_status.php";
require_once dirname(__FILE__) . "/../services/PropertiesRestService.php";
require_once dirname(__FILE__) . "/../properties/properties_library.php";

/**
 * @return array<string,mixed>|null Null when the caller cannot view the project.
 */
function template_workspace_get_info($template_id)
{
    $template_id = (int) $template_id;
    if ($template_id < 1 || empty($_SESSION['toolkits_logon_id'])
        || (!is_user_permitted('projectadmin') && !has_rights_to_this_template($template_id, $_SESSION['toolkits_logon_id']))) {
        return null;
    }

    properties_rest_load_language_sets();
    $_SESSION["XAPI_PROXY"] = $template_id;

    $statistics_available = statistics_prepare($template_id);
    $media = properties_rest_media_quota_payload($template_id);
    // The sidebar needs the project size, not file paths or media-management data.
    $media_summary = array_intersect_key($media, array_flip(array('panel', 'templateId', 'quotaMb', 'quotaBytes', 'error')));

    $info = array(
        'template_id' => $template_id,
        'role' => get_user_access_rights($template_id),
        'labels' => array(
            'id' => PROJECT_INFO_ID,
            'created' => PROJECT_INFO_CREATED,
            'modified' => PROJECT_INFO_MODIFIED,
            'template' => PROJECT_INFO_FRAMEWORK,
            'player' => PROJECT_INFO_RUNTIME,
            'size' => PROJECT_INFO_MEDIA,
            'access' => PROJECT_INFO_ACCESS,
            'views' => PROJECT_INFO_NRVIEWSTITLE,
            'url' => PROJECT_INFO_URL,
            'shared' => PROJECT_INFO_SHARED,
            'notShared' => PROJECT_INFO_NOTSHARED,
            'embed' => PROJECT_INFO_EMBEDCODE,
            'ltiPublished' => PROJECT_INFO_LTI_PUBLISHED,
            'xapiPublished' => PROJECT_INFO_XAPI_PUBLISHED,
            'rssEnabled' => PROJECT_INFO_RSS_SYNDICATION_RSSENABLED,
            'exportEnabled' => PROJECT_INFO_RSS_SYNDICATION_EXPORTENABLED,
            'syndicationEnabled' => PROJECT_INFO_RSS_SYNDICATION_SYNDICATIONENABLED,
            'harvesting' => PROJECT_INFO_OAI,
        ),
        'panels' => array(
            'project' => properties_rest_project_payload($template_id, false, ''),
            'media' => $media_summary,
            'sharing' => sharing_summary_project_payload($template_id),
            'publication' => template_workspace_publication_payload($template_id),
        ),
        'fetch_statistics' => (bool) $statistics_available->available,
        'lrs' => isset($statistics_available->lrs) ? $statistics_available->lrs : null,
        'dashboard' => isset($statistics_available->dashboard) ? $statistics_available->dashboard : null,
        'lti_published' => isset($statistics_available->published) ? (bool) $statistics_available->published : false,
        'lti_url' => isset($statistics_available->url) ? $statistics_available->url : null,
        'xapi_url' => isset($statistics_available->xapi_url) ? $statistics_available->xapi_url : null,
    );

    return $info;
}

/** Only publication flags are needed by the workspace sidebar. */
function template_workspace_publication_payload($template_id)
{
    global $xerte_toolkits_site;
    $p = $xerte_toolkits_site->database_table_prefix;
    $row = db_query_one("select rss, export, syndication from {$p}templatesyndication where template_id=?", array($template_id));
    $harvesting = null;
    if (!empty($xerte_toolkits_site->oai_pmh)) {
        $oai = db_query_one("select status from {$p}oai_publish where template_id=? order by audith_id desc limit 1", array($template_id));
        $harvesting = $oai && $oai['status'] === 'published';
    }
    return array(
        'rss' => $row && $row['rss'] === 'true',
        'export' => $row && $row['export'] === 'true',
        'syndication' => $row && $row['syndication'] === 'true',
        'harvesting' => $harvesting,
    );
}
