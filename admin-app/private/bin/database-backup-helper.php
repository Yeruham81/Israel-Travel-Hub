<?php
declare(strict_types=1);

// Private CLI helper. Never emit credentials, SQL, exception messages or paths.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit(1); }
ini_set('display_errors', '0');
ini_set('log_errors', '0');

function backupOption(string $value): string {
    if (preg_match('/[\x00-\x1f\x7f]/', $value)) throw new RuntimeException('Invalid option');
    return '"' . str_replace(['\\','"'], ['\\\\','\\"'], $value) . '"';
}
function backupWrite(string $path, string $content): void {
    $file = fopen($path, 'xb');
    if ($file === false) throw new RuntimeException('Cannot create private file');
    try {
        if (!chmod($path, 0600) || fwrite($file, $content) !== strlen($content) || !fflush($file))
            throw new RuntimeException('Cannot write private file');
    } finally { fclose($file); }
}
try {
    if ($argc < 4 || $argc > 5) throw new RuntimeException('Invalid arguments');
    [, $action, $private, $stage] = $argv;
    $kind=$argv[4]??"manual";
    if (!in_array($kind,["manual","scheduled","pre-schema"],true)) throw new RuntimeException("Invalid backup kind");
    umask(0077);
    if ($action==='storage') {
        require_once dirname(__DIR__).'/src/BackupStorage.php';
        if (realpath($private)!==$private || basename($private)!=='private-admin'
            || $stage!==dirname($private).'/private-admin-db-backups') throw new RuntimeException('Unsafe path');
        $inventory=\ITH\Admin\backup_inventory($stage);
        if ($kind==='scheduled') {
            foreach ($inventory['rows'] as $r) {
                if ($r['kind']==='scheduled' && $r['date']->format('Y-m-d')===gmdate('Y-m-d')
                    && \ITH\Admin\backup_integrity($stage,$r)) {
                    echo "SKIP\n"; exit(0);
                }
            }
        }
        $config=require $private.'/config.php';
        $limit=\ITH\Admin\backup_storage_limit($stage,$inventory,$config);
        if ($limit<1048576) throw new RuntimeException('Insufficient backup storage');
        echo $limit."\n"; exit(0);
    }
    if (realpath($private) !== $private || basename($private) !== 'private-admin'
        || !is_dir($stage) || realpath($stage) !== $stage
        || !in_array(dirname($stage), [$private, dirname($private).'/private-admin-db-backups'], true)
        || (fileperms($stage) & 0777) !== 0700
        || !preg_match('/^\.db-backup-[A-Za-z0-9]+$/D', basename($stage)))
        throw new RuntimeException('Unsafe private directory');

    if ($action === 'prepare') {
        $configPath = $private . '/config.php';
        if (!is_file($configPath) || is_link($configPath)) throw new RuntimeException('Invalid config');
        $cfg = require $configPath;
        $dsn = $cfg['db_dsn'] ?? null;
        if (!is_string($dsn) || !str_starts_with($dsn, 'mysql:')
            || !is_string($cfg['db_user'] ?? null) || !is_string($cfg['db_password'] ?? null))
            throw new RuntimeException('Invalid MySQL configuration');
        $fields = [];
        foreach (explode(';', substr($dsn, 6)) as $entry) {
            if ($entry === '') continue;
            $pair = explode('=', $entry, 2);
            if (count($pair) !== 2 || !in_array($pair[0], ['host','port','dbname','charset','unix_socket'], true)
                || isset($fields[$pair[0]])) throw new RuntimeException('Unsupported DSN');
            $fields[$pair[0]] = $pair[1];
        }
        $database = $fields['dbname'] ?? '';
        if (!preg_match('/^[A-Za-z0-9_]+$/D', $database)
            || (isset($fields['charset']) && $fields['charset'] !== 'utf8mb4'))
            throw new RuntimeException('Unsupported database configuration');
        // Same existing PDO configuration; no user-supplied SQL or identifiers.
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        if ($pdo->query('SELECT DATABASE()')->fetchColumn() !== $database)
            throw new RuntimeException('Unexpected database');
        $tables = $pdo->query("SELECT TABLE_TYPE, ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()")->fetchAll(PDO::FETCH_ASSOC);
        $count = 0;
        foreach ($tables as $table) {
            if ($table['TABLE_TYPE'] === 'VIEW') continue;
            if ($table['TABLE_TYPE'] !== 'BASE TABLE' || strcasecmp((string)$table['ENGINE'], 'InnoDB') !== 0)
                throw new RuntimeException('Nontransactional table or unsupported object');
            $count++;
        }
        if ($count === 0) throw new RuntimeException('Empty schema');
        $options = "[client]\nuser=".backupOption($cfg['db_user'])."\npassword=".backupOption($cfg['db_password'])."\ndefault-character-set=utf8mb4\n";
        foreach (['host'=>'host','port'=>'port','unix_socket'=>'socket'] as $key=>$option) {
            if (isset($fields[$key])) $options .= $option.'='.backupOption($fields[$key])."\n";
        }
        // Explicit host if no socket/host supplied: PDO's default local connection.
        if (!isset($fields['host'], $fields['unix_socket']) && !isset($fields['host']) && !isset($fields['unix_socket'])) $options .= "host=localhost\n";
        backupWrite($stage.'/client.cnf', $options);
        backupWrite($stage.'/database-name', $database."\n");
        backupWrite($stage.'/table-count', (string)$count."\n");
        exit(0);
    }
    if ($action !== 'manifest') throw new RuntimeException('Unknown action');
    $file = $stage.'/database.sql.gz';
    if (!is_file($file) || is_link($file) || (fileperms($file) & 0777) !== 0600)
        throw new RuntimeException('Unsafe backup file');
    $size = filesize($file);
    $hash = hash_file('sha256', $file);
    $count = (int)file_get_contents($stage.'/table-count');
    if ($size === false || $size < 20 || $hash === false || $count < 1)
        throw new RuntimeException('Incomplete backup');
    backupWrite($stage.'/manifest.json', json_encode([
        'format_version'=>1, 'type'=>'database', 'kind'=>$kind,
        'created_at'=>gmdate('Y-m-d\TH:i:s\Z'), 'file'=>'database.sql.gz',
        'compression'=>'gzip', 'bytes'=>$size, 'sha256'=>$hash, 'base_tables'=>$count,
    ], JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR)."\n");
} catch (Throwable $error) {
    fwrite(STDERR, "Database backup helper failed (configuration, schema or private storage).\n");
    exit(1);
}
