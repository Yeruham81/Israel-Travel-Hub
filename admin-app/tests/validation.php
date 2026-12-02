<?php
declare(strict_types=1);
namespace ITH\Admin;

require dirname(__DIR__) . '/private/src/Core.php';
require dirname(__DIR__) . '/private/src/Auth.php';

function verify(bool $condition, string $message): void {
    if (!$condition) { fwrite(STDERR, "FAIL: $message\n"); exit(1); }
}
function rejects(callable $callback): bool {
    try { $callback(); return false; }
    catch (\RuntimeException $error) { return true; }
}
verify(role_allows('owner', 'users'), 'Only owners may manage users');
foreach (['analytics','affiliate'] as $module) {
    verify(role_allows('owner',$module),'Owner can view reporting module');
    foreach (['admin','editor','viewer'] as $role) verify(!role_allows($role,$module),'Reporting module restricted to owner');
}
verify(!role_allows('admin', 'users'), 'Administrators cannot add owner accounts');
verify(role_allows('editor', 'seo'), 'Editors can prepare SEO');
verify(!role_allows('viewer', 'redirects'), 'Viewers cannot modify redirects');
verify(role_allows('viewer', 'inbox'), 'Viewers may read inbox details');
verify(!can_delete_enquiry(['role'=>'viewer']), 'Viewers cannot delete messages');
verify(!can_delete_enquiry(['role'=>'editor']), 'Editors cannot delete messages');
verify(can_delete_enquiry(['role'=>'owner']), 'Owners may delete messages');
verify(can_delete_enquiry(['role'=>'admin']), 'Administrators may delete messages');
verify(!role_allows('editor', 'backups'), 'Editors cannot access backups');

verify(assert_path('/travel-blog/uber-in-israel/') === '/travel-blog/uber-in-israel/', 'Standard guide URL');
verify(rejects(fn() => assert_path('//external/')), 'Protocol-relative URLs blocked');
verify(rejects(fn() => assert_path('/../../secret')), 'Traversal URLs blocked');
verify(rejects(fn() => assert_path('/path?query=1')), 'Queries blocked in redirect paths');
verify(rejects(fn() => assert_redirect_destination('/foo/', '/foo/')), 'Self-redirect blocked');
verify(rejects(fn() => assert_redirect_destination('/admin/', '/foo/')), 'Admin redirect blocked');
verify(rejects(fn() => assert_redirect_destination('/foo/', '/api/secret/')), 'API redirect blocked');
verify(rejects(fn() => allowed('super_admin', ['admin','editor','viewer'])), 'Unsupported role blocked');
verify(rejects(fn() => validate_new_user('bad name', 'a-long-test-password', 'editor')), 'Invalid user handle blocked');
verify(rejects(fn() => validate_new_user('validname', 'short', 'editor')), 'Weak account password blocked');

$htaccess = file_get_contents(dirname(__DIR__) . '/web/.htaccess');
verify(strpos($htaccess, 'DirectoryIndex index.php') !== false, 'PHP entrypoint configured');
verify(ADMIN_REFERRER_POLICY === 'same-origin', 'Browser POST retains same-origin Origin');
verify(str_contains($htaccess, 'Header always set Referrer-Policy "' . ADMIN_REFERRER_POLICY . '"'), 'Apache and PHP referrer policies agree');
$_SESSION = ['csrf' => str_repeat('a', 64)];
$_SERVER['REQUEST_METHOD'] = 'POST';
$_SERVER['HTTP_HOST'] = 'www.israel-taxi.com';
$_POST = ['csrf' => $_SESSION['csrf']];
$_SERVER['HTTP_ORIGIN'] = 'https://www.israel-taxi.com';
assert_post_csrf();
foreach (['null', 'https://foreign.example', 'http://www.israel-taxi.com', 'https://www.israel-taxi.com:444'] as $origin) {
    $_SERVER['HTTP_ORIGIN'] = $origin;
    try {
        assert_post_csrf();
        verify(false, 'Untrusted Origin must be rejected');
    } catch (CsrfRejected $error) {
        verify(true, 'Untrusted Origin rejected');
    }
}
$_SERVER['HTTP_ORIGIN'] = 'https://www.israel-taxi.com';
$_POST['csrf'] = str_repeat('b', 64);
try {
    assert_post_csrf();
    verify(false, 'Mismatched CSRF must be rejected');
} catch (CsrfRejected $error) {
    verify(true, 'Mismatched CSRF rejected');
}
unset($_SERVER['HTTP_ORIGIN']);
$_POST['csrf'] = $_SESSION['csrf'];
assert_post_csrf(); // Non-browser clients still require the session token.
$_SERVER['REQUEST_METHOD'] = 'GET';
verify(rejects(fn() => assert_post_csrf()), 'Non-POST request rejected');
$_POST = [];
$_SESSION = [];
fwrite(STDOUT, "PASS: PHP admin roles, path safety, passwords and entrypoint security\n");
