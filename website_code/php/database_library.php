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
require_once(dirname(__FILE__) . "/error_library.php");
/** 	
 * 
 * Database library, code for connecting to the database
 *
 * @author Patrick Lockley
 * @version 1.0
 * @package
 */
// horrible includes.
if (function_exists('database_connect')) {
    return;
}

/**
 * Create PDO connection to the database.
 * @return PDO instance
 * @throws PDOException if it's not setup / working etc.
 */
function database_connect() 
{
    global $xerte_toolkits_site;
    /*
     * Try to connect
     */

    $dsn = false;

    if($xerte_toolkits_site->database_type == 'sqlite') {
        $dsn = "sqlite:{$xerte_toolkits_site->database_location}";
        /* not relevant parameters */
        $xerte_toolkits_site->database_username = null;
        $xerte_toolkits_site->database_password = null;
    }

    if($dsn == false) {
        // default to MySQL.
        if (isset($xerte_toolkits_site->database_name))
        {
            $dsn = "mysql:dbname={$xerte_toolkits_site->database_name};host={$xerte_toolkits_site->database_host}";
        }
        else if (isset($xerte_toolkits_site->database_host))
        {
            $dsn = "mysql:host={$xerte_toolkits_site->database_host}";
        }
        else
        {
            return false;
        }
    }

    $options = array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION);

    try
    {
        $db_connection = new PDO($dsn, $xerte_toolkits_site->database_username, $xerte_toolkits_site->database_password, $options);
    }
    catch(PDOException $e) {
        _debug("Failed to connect to db: {$e->getMessage()}");
        return false;
    }
    $db_connection->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_SILENT);

    return $db_connection;
}

/**
 * @return boolean true if it looks like the database will work.
 */
function database_is_setup($xerte_toolkits_site) {

    /* sqlite will create a database on trying to connect if it doesn't exist and it can ... hence file_exists() */
    if($xerte_toolkits_site->database_type == 'sqlite') {
        return file_exists($xerte_toolkits_site->database_location);
    } 

    $connection = false;
    try {
        $connection = database_connect();
        if ($connection === false)
            return false;
        return true;
    }
    catch(PDOException $e) {
        _debug("Failed to check if db is working : {$e->getMessage()}");
    }
    return false;
}

/**
 * Execute an SQL query.
 * If it's a select query, then we return a list of all results found (array, string keys).
 * If it's an update or delete query, we return a count of how many rows were changed.
 * If it's an insert query we return the auto-increment id (if appropriate) (lastInsertId()).
 * If the query fails, we should return boolean false.
 *
 * @param string $sql e.g. "SELECT * FROM users WHERE name = ? OR name = ?" or one with named placeholders (... WHERE name = :name OR blah = :fish ...)
 * @param array $params (optional) e.g. array('bob', "david's") or you can use named parameters like array('name' => 'blah', 'job' => 'fish');
 * @return array|boolean false|int 
 */
function db_query($sql, $params = array())
{
    $connection = database_connect();

    _debug("Running : $sql", 1);
    _debug("   parameters: " . print_r($params, true));

    $statement = $connection->prepare($sql);


    $ok = $statement->execute($params);
    if ($ok === false) {
        _debug("Failed to execute query : $sql : " . print_r($statement->errorInfo(), true));
        $statement = null;
        $connection = null;
        return false;
    }

    if(preg_match('/^select/i', $sql)) { 
        $rows = array();
        while($row = $statement->fetch(PDO::FETCH_ASSOC)) {
            $rows[] = $row;
        }
        $statement = null;
        $connection = null;
        return $rows;
    }
    else if(preg_match('/^(update|delete)/i', $sql)) {
        return $statement->rowCount();  /* number of rows affected */
    }
    else if(preg_match('/^insert/i', $sql)) {
        $lastid = $connection->lastInsertId();;
        $statement = null;
        $connection = null;
        return $lastid;
    }
    else if(preg_match('/^(show)/i', $sql))
    {
        // Just fetch all and return result
        $r = $statement->fetchAll();
        $statement = null;
        $connection = null;
        return $r;
    }
    $statement = null;
    $connection = null;
    return $ok;
}

/**
 * Convienance query for db_query - retrieve one row
 * @param string $sql
 * @param array $params (optional)
 * @return array (db row) or null
 */
function db_query_one($sql, $params = array())
{
    $results = db_query($sql, $params);

    if ($results !== false && gettype($results) == 'array' && sizeof($results) > 0) {
        return $results[0];
    } else if (gettype($results) == 'string' || gettype($results) == 'integer') {
        return $results;
    }

    return null;
}

/** Use the same connection so every query belongs to the same database transaction. */
function sharing_query(PDO $db, $sql, array $params = array())
{
    try {
        $statement = $db->prepare($sql);
        if (!$statement || !$statement->execute($params)) {
            throw new RuntimeException('Unable to complete the database operation', 500);
        }
        return $statement;
    } catch (PDOException $e) {
        throw new RuntimeException('Unable to complete the database operation', 500, $e);
    }
}

/**
 * Use a transaction when the existing tables support rollback. Do not change
 * the installation's storage engine. Callers can undo file changes and any
 * non-transactional writes through the failure callback.
 */
function sharing_transaction($kind, $id, callable $change, $on_failure = null)
{
    global $xerte_toolkits_site;
    if (empty($_SESSION['toolkits_logon_id'])) {
        throw new InvalidArgumentException('No access', 403);
    }
    $db = database_connect();
    if (!$db instanceof PDO) {
        throw new RuntimeException('Unable to connect to the database', 500);
    }
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $prefix = $xerte_toolkits_site->database_table_prefix;
    $mysql = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
    $can_rollback = true;
    if ($mysql) {
        $tables = array_map(function ($table) use ($prefix) { return $prefix . $table; },
            array('templatedetails', 'templaterights', 'template_group_rights', 'folderdetails', 'folderrights', 'folder_group_rights'));
        $count = sharing_query($db, "select count(*) from information_schema.TABLES where TABLE_SCHEMA=DATABASE() and ENGINE='InnoDB' and TABLE_NAME IN (?,?,?,?,?,?)", $tables)->fetchColumn();
        $can_rollback = (int) $count === count($tables);
    }
    $table = $prefix . ($kind === 'folder' ? 'folderdetails' : 'templatedetails');
    $key = $kind === 'folder' ? 'folder_id' : 'template_id';
    $lock_name = null;
    if ($mysql && !$can_rollback) {
        // Older tables may not provide row locks. Keep two sharing requests for
        // this item from writing at once without changing the table's engine.
        $database = sharing_query($db, 'select DATABASE()')->fetchColumn();
        $lock_name = 'xerte_share_' . md5($database . ':' . $prefix . ':' . $kind . ':' . $id);
        if ((int) sharing_query($db, 'select GET_LOCK(?, 10)', array($lock_name))->fetchColumn() !== 1) {
            throw new RuntimeException('This item is being changed; please retry', 409);
        }
    }
    try {
        if ($can_rollback && !$db->beginTransaction()) throw new RuntimeException('Unable to start the database operation', 500);
    } catch (PDOException $e) {
        throw new RuntimeException('Unable to start the database operation', 500, $e);
    }
    try {
        $resource = sharing_query($db, "select * from $table where $key = ?" . ($mysql && $can_rollback ? ' FOR UPDATE' : ''), array($id))->fetch(PDO::FETCH_ASSOC);
        if (!$resource) {
            throw new InvalidArgumentException('Resource not found', 404);
        }
        $result = $change($db, $resource, $can_rollback);
        if ($can_rollback && !$db->commit()) {
            throw new RuntimeException('Unable to save the database operation', 500);
        }
        return $result;
    } catch (Throwable $e) {
        if ($can_rollback) {
            // A lost connection can leave us unsure whether the save succeeded.
            // Do not undo files based on an unconfirmed database rollback.
            try {
                $rolled_back = $db->inTransaction() && $db->rollBack();
            } catch (PDOException $rollback_error) {
                throw new RuntimeException('Operation outcome could not be confirmed; check project state before retrying', 500, $rollback_error);
            }
            if (!$rolled_back) {
                throw new RuntimeException('Operation outcome could not be confirmed; check project state before retrying', 500, $e);
            }
        }
        if ($on_failure !== null) {
            $on_failure($db, $can_rollback);
        }
        if ($e instanceof PDOException) throw new RuntimeException('Unable to complete the database operation', 500, $e);
        throw $e;
    } finally {
        if ($lock_name !== null) {
            // Closing the connection also releases the lock if the connection failed.
            try { sharing_query($db, 'select RELEASE_LOCK(?)', array($lock_name)); }
            catch (RuntimeException $e) { _debug('Unable to release sharing lock; connection will close'); }
        }
    }
}
