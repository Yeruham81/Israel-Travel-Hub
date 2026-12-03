<?php
declare(strict_types=1);

namespace ITH\Admin;

use RuntimeException;

function login(string $username, string $password): bool {
    if (!preg_match('/^[a-zA-Z][a-zA-Z0-9_.-]{2,63}$/D', $username) || strlen($password) > 200) { audit_security(null,'login_failed');return false; }
    $cfg = config();
    $subject = hash_hmac('sha256', strtolower($username) . '|' . (string) ($_SERVER['REMOTE_ADDR'] ?? ''), (string) ($cfg['audit_hmac_secret'] ?? ''));
    if (!preg_match('/^[a-f0-9]{64}$/D', (string) ($cfg['audit_hmac_secret'] ?? ''))) {
        throw new RuntimeException('Secure login limiter is not configured.');
    }
    $window = query_one(
        'SELECT COUNT(*) AS attempts FROM admin_login_attempts WHERE subject_hash = ? AND attempted_at > (NOW() - INTERVAL 15 MINUTE)',
        [$subject]
    );
    if ((int) ($window['attempts'] ?? 0) >= 6) { audit_security(null,'login_blocked');return false; }
    $user = query_one('SELECT * FROM admin_users WHERE username = ? AND deleted_at IS NULL LIMIT 1', [$username]);
    // Balance response timing even if no account exists.
    $fallback = '$2y$12$abcdefghijklmnopqrstuvCQJ2M3z1fv88arzyMfhJitD9VMllofW';
    $valid = password_verify($password, $user['password_hash'] ?? $fallback);
    if (!$valid || !$user || !(bool)$user['active']) {
        db()->prepare('INSERT INTO admin_login_attempts (subject_hash) VALUES (?)')->execute([$subject]);
        audit_security(null,'login_failed','users',$user?(string)$user['id']:null);
        return false;
    }
    db()->prepare('DELETE FROM admin_login_attempts WHERE subject_hash = ?')->execute([$subject]);
    db()->prepare('UPDATE admin_users SET last_login_at = NOW() WHERE id = ?')->execute([(int) $user['id']]);
    session_regenerate_id(true);
    $_SESSION = [
        'user_id' => (int) $user['id'],
        'auth_version' => (int) $user['auth_version'],
        'created' => time(), 'last_seen' => time(),
        'csrf' => bin2hex(random_bytes(32)),
    ];
    audit_best_effort((int) $user['id'], 'login', 'users', (string) $user['id']);
    return true;
}

function logout(): void {
    $id = $_SESSION['user_id'] ?? null;
    if (is_int($id)) audit_best_effort($id, 'logout', 'users', (string) $id);
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
    }
    session_destroy();
}

function validate_account_password(string $password): void {
    // Explicit bcrypt boundary; legacy hashes continue to verify on login.
    if (strlen($password)<14||strlen($password)>72||str_contains($password,"\0")) {
        throw new RuntimeException('Use a unique password of 14–72 bytes (ASCII characters recommended).');
    }
}
function account_roles(): array {
    return ['owner'=>'Owner','admin'=>'Administrator','editor'=>'Editor','viewer'=>'Viewer'];
}
function validate_new_user(string $username,string $password,string $role): void {
    if (!preg_match('/^[a-zA-Z][a-zA-Z0-9_.-]{2,63}$/D',$username)) throw new RuntimeException('Username must be 3–64 characters, starting with a letter.');
    validate_account_password($password);
    allowed($role,array_keys(account_roles()));
}
function account_profile(string $name,string $email): array {
    if (safe_length($name)>120||preg_match('/[\x00-\x1f\x7f]/',$name)) throw new RuntimeException('Invalid full name.');
    if ($email!==''&&(strlen($email)>254||!filter_var($email,FILTER_VALIDATE_EMAIL))) throw new RuntimeException('Enter a valid email address.');
    return [$name===''?null:$name,$email===''?null:$email];
}
/** Serialize all account changes, recheck the actor and target under lock. */
function account_transaction(int $actor,callable $operation,bool $ownerOnly=true): void {
    $pdo=db();$pdo->beginTransaction();
    try {
        $rows=query_all('SELECT id,username,role,active,deleted_at,must_change_password,auth_version FROM admin_users ORDER BY id FOR UPDATE');
        $accounts=[];foreach($rows as $row) $accounts[(int)$row['id']]=$row;
        $identity=$accounts[$actor]??null;
        if (!$identity||!(bool)$identity['active']||$identity['deleted_at']!==null
            ||($ownerOnly&&($identity['role']!=='owner'||(bool)$identity['must_change_password']))) throw new RuntimeException('You do not have permission to manage accounts.');
        if (isset($_SESSION['user_id'])&&($_SESSION['user_id']!==$actor||($_SESSION['auth_version']??null)!==(int)$identity['auth_version'])) throw new RuntimeException('Your session has expired. Sign in again.');
        $operation($pdo,$accounts);
        $pdo->commit();
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}
function account_target(array $accounts,int $id): array {
    $target=$accounts[$id]??null;
    if (!$target||$target['deleted_at']!==null) throw new RuntimeException('Unknown or archived account.');
    return $target;
}
function account_protect_owner(array $accounts,array $target,string $newRole,bool $active): void {
    if ($target['role']!=='owner'||!(bool)$target['active']||($newRole==='owner'&&$active)) return;
    foreach ($accounts as $other) {
        if ($other['id']!==$target['id']&&$other['role']==='owner'&&(bool)$other['active']&&$other['deleted_at']===null) return;
    }
    throw new RuntimeException('At least one active owner must remain.');
}
function create_user(int $actor,string $username,string $password,string $role,string $name='',string $email=''): void {
    validate_new_user($username,$password,$role);[$name,$email]=account_profile($name,$email);
    $hash=password_hash($password,PASSWORD_BCRYPT);
    account_transaction($actor,static function($pdo,$accounts) use ($actor,$username,$hash,$role,$name,$email) {
        // Preserve the unique identifier even after archival.
        foreach ($accounts as $account) if (strcasecmp($account['username'],$username)===0) throw new RuntimeException('That username is already in use.');
        try {
            $pdo->prepare('INSERT INTO admin_users (username,password_hash,role,full_name,email,must_change_password,password_changed_at) VALUES (?,?,?,?,?,1,NOW())')->execute([$username,$hash,$role,$name,$email]);
        } catch (\PDOException $e) {
            if (($e->errorInfo[1]??null)===1062) throw new RuntimeException('That username is already in use.');
            throw $e;
        }
        audit($actor,'create','users',(string)$pdo->lastInsertId(),['role'=>$role]);
    });
}
function update_user(int $actor,int $targetId,string $role,bool $active,?string $name=null,?string $email=null): void {
    allowed($role,array_keys(account_roles()));
    $profile=$name!==null&&$email!==null?account_profile($name,$email):null;
    account_transaction($actor,static function($pdo,$accounts) use ($actor,$targetId,$role,$active,$profile) {
        $target=account_target($accounts,$targetId);
        if ($actor===$targetId&&($role!==$target['role']||!$active)) throw new RuntimeException('You cannot change your own administrative access.');
        account_protect_owner($accounts,$target,$role,$active);
        $changed=$role!==$target['role']||$active!==(bool)$target['active'];
        $sql='UPDATE admin_users SET role=?,active=?,auth_version=auth_version+?';
        $params=[$role,$active?1:0,$changed?1:0];
        if ($profile!==null) { $sql.=',full_name=?,email=?';$params=array_merge($params,$profile); }
        $params[]=$targetId;
        $pdo->prepare($sql.' WHERE id=?')->execute($params);
        audit($actor,'update','users',(string)$targetId,['previous_role'=>$target['role'],'previous_active'=>(bool)$target['active'],'role'=>$role,'active'=>$active,'sessions_revoked'=>$changed]);
    });
}
function change_user_password(int $actor,int $targetId,string $password): void {
    validate_account_password($password);
    $self=$actor===$targetId;$hash=password_hash($password,PASSWORD_BCRYPT);
    account_transaction($actor,static function($pdo,$accounts) use ($actor,$targetId,$hash,$self,$password) {
        account_target($accounts,$targetId);
        if ($self) {
            $existing=query_one('SELECT password_hash FROM admin_users WHERE id=?',[$targetId]);
            if ($existing&&password_verify($password,$existing['password_hash'])) throw new RuntimeException('Choose a different password.');
        }
        $pdo->prepare('UPDATE admin_users SET password_hash=?,must_change_password=?,password_changed_at=NOW(),auth_version=auth_version+1 WHERE id=?')->execute([$hash,$self?0:1,$targetId]);
        audit($actor,$self?'change_password':'reset_password','users',(string)$targetId);
    },!$self);
    if ($self) {
        $_SESSION['auth_version']=(int)$_SESSION['auth_version']+1;
        session_regenerate_id(true);
        $_SESSION['csrf']=bin2hex(random_bytes(32));
    }
}
function revoke_user_sessions(int $actor,int $targetId): void {
    account_transaction($actor,static function($pdo,$accounts) use ($actor,$targetId) {
        account_target($accounts,$targetId);
        $pdo->prepare('UPDATE admin_users SET auth_version=auth_version+1 WHERE id=?')->execute([$targetId]);
        audit($actor,'revoke_sessions','users',(string)$targetId);
    });
}
function archive_user(int $actor,int $targetId): void {
    if ($actor===$targetId) throw new RuntimeException('You cannot delete your own account.');
    account_transaction($actor,static function($pdo,$accounts) use ($actor,$targetId) {
        $target=account_target($accounts,$targetId);account_protect_owner($accounts,$target,$target['role'],false);
        $pdo->prepare('UPDATE admin_users SET active=0,deleted_at=NOW(),full_name=NULL,email=NULL,password_hash=?,must_change_password=0,auth_version=auth_version+1 WHERE id=?')->execute([password_hash(bin2hex(random_bytes(32)),PASSWORD_BCRYPT),$targetId]);
        audit($actor,'archive','users',(string)$targetId);
    });
}
function user_activity(int $id): array {
    return query_all("SELECT a.occurred_at,a.action,u.username AS actor FROM admin_audit a LEFT JOIN admin_users u ON u.id=a.actor_id WHERE a.module='users' AND a.item_id=? ORDER BY a.id DESC LIMIT 50",[(string)$id]);
}
