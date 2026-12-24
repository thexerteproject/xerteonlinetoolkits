<?php
/**
 *
 * upload file to jqgrid template, allows the site to add a csv to a local jqgrid
 *
 * @author Timo Boer
 * @version 1.0
 * @package
 */

require_once(dirname(__FILE__) . "/../config.php");

// Check for a valid logged in user
if (!isset($_SESSION['toolkits_logon_username']) && !is_user_permitted("projectadmin")) {
    _debug("Session is invalid or expired");
    die('{"status": "error", "message": "Session is invalid or expired"}');
}

function reject_csv_upload($message)
{
    http_response_code(400);
    header('Content-Type: application/json');
    die(json_encode(array('status' => 'error', 'message' => $message)));
}

$upload = isset($_FILES['fileToUpload']) ? $_FILES['fileToUpload'] : null;
if (!is_array($upload) || !isset($upload['error']) || $upload['error'] !== UPLOAD_ERR_OK
    || !isset($upload['name'], $upload['tmp_name'])
    || !is_string($upload['name']) || !is_string($upload['tmp_name'])
    || !is_uploaded_file($upload['tmp_name'])) {
    reject_csv_upload('The CSV file could not be uploaded. Please try again.');
}
if (strtolower(pathinfo($upload['name'], PATHINFO_EXTENSION)) !== 'csv') {
    reject_csv_upload('Please upload a .csv file.');
}

$contents = file_get_contents($upload['tmp_name']);
// CSV is text: reject binary control bytes, while allowing tabs and line endings.
if ($contents === false || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $contents)) {
    reject_csv_upload('Please upload a CSV text file. Binary files are not supported.');
}
$contents = preg_replace('/^\xEF\xBB\xBF/', '', $contents);
if (trim($contents) === '') {
    reject_csv_upload('The CSV file is empty.');
}

$merge = isset($_POST['merge']);
$file = preg_split('/\r\n|\n|\r/', $contents);
if (end($file) === '') {
    array_pop($file);
}
$result = '';
$nr_columns = x_clean_input($_POST['colNum'], 'numeric');

//determine separator
$separator = get_delimiter($file, $nr_columns);
$csv = array_map(function($data) use ($separator) { return str_getcsv($data, $separator);}, $file);

//if $merge is set then we want to keep the old grid
if ($merge){
    $old_grid = json_decode(x_clean_input_json($_POST['old_data']), true);
    //drop row indicator
    foreach ($old_grid as $key => $row){
        array_shift($old_grid[$key]);
    }
    $result = parse_data($result, $old_grid, $nr_columns);
}
$result = parse_data($result, $csv, $nr_columns);
$result = substr($result, 0 , -2);
echo json_encode(array('type' => $_POST["type"], 'csv' => $result, 'gridId' => x_clean_input($_POST["gridId"]) ));

function parse_data($csv_parsed, $input, $nr_columns)
{
    //check if supplied file has correct size, if not drop or add cells and add to csv_parced
    foreach ($input as $key => $row) {
        if (count($row) < $nr_columns) {
            for ($i = 0; $i < $nr_columns - count($row); $i++) {
                $input[$key][] = " ";
            }
            $row = $input[$key];
        } elseif (count($row) > $nr_columns) {
            for ($i = 0; $i < count($row) - $nr_columns; $i++) {
                array_pop($input[$key]);
            }
            $row = $input[$key];
        }
        foreach ($row as $value) {
            if ($value === "") {
                $value = " ";
            }
            $csv_parsed .= $value . "|";
        }
        $csv_parsed .= "|";
    }
    return $csv_parsed;
}

function get_delimiter($file ,$nr_columns)
{
    $top10 = array_slice(array_filter($file, function($row) { return trim($row) !== ''; }), 0, 10);
    $separator = ';'; // Preserve the existing fallback when candidates tie.
    $best_matches = -1;
    foreach (array(';', ',', "\t") as $candidate) {
        $matches = 0;
        foreach ($top10 as $row) {
            if (count(str_getcsv($row, $candidate)) == $nr_columns) {
                $matches++;
            }
        }
        if ($matches > $best_matches) {
            $best_matches = $matches;
            $separator = $candidate;
        }
    }
    return $separator;
}
