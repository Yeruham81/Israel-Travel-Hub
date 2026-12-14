<?php
declare(strict_types=1);

use ITH\Admin\CsrfRejected;
use function ITH\Admin\{web_security, session_start_securely, current_user, render_login,
    render_header, render_module, render_footer, assert_post_csrf, text_input, password_input,
    login, handle_action, export_registry, require_permission, notice, redirect};

$privateSrc = dirname(__DIR__, 2) . '/private-admin/src/';
require_once $privateSrc . 'Core.php';
require_once $privateSrc . 'Auth.php';
require_once $privateSrc . 'Actions.php';
require_once $privateSrc . 'PriceRegistry.php';
require_once $privateSrc . 'Operations.php';
require_once $privateSrc . 'Views.php';
require_once $privateSrc . 'Turnstile.php';

web_security();
session_start_securely();

try {
    $user = current_user();
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        assert_post_csrf();
        $action = text_input('action', 50);
        if ($action === 'login') {
            $username = is_string($_POST['username']??null)?trim($_POST['username']):'';
            $password = is_string($_POST['password']??null)?$_POST['password']:'';
            if (!is_string($_POST['password']??null)) $username='';
            if (login($username, $password)) redirect('dashboard');
            http_response_code(401);
            render_login('Incorrect username or password, or too many attempts. Please retry later.');
            exit;
        }
        if (!$user) {
            http_response_code(401);
            render_login('Your session has expired. Sign in again.');
            exit;
        }
        if (!empty($user['must_change_password']) && !in_array($action,['change_own_password','logout'],true)) redirect('password');
        if ($action==='save_content_draft') {
            require_once $privateSrc.'ContentViews.php';
            \ITH\Admin\content_draft_action($user,$_POST);
        }
        if ($action==='validate_content_draft') {
            require_once $privateSrc.'ContentViews.php';
            \ITH\Admin\content_draft_validation_action($user,$_POST,true);
        }
        if ($action==='approve_content_review') {
            require_once $privateSrc.'ContentViews.php';
            \ITH\Admin\content_review_action($user,$_POST);
        }
        if ($action==='publish_content_review') {
            require_once $privateSrc.'ContentViews.php';
            \ITH\Admin\content_publication_action($user,$_POST,true);
        }
        if ($action==='refresh_reports') {
            require_once $privateSrc.'AnalyticsRefresh.php';
            \ITH\Admin\analytics_refresh_action($user);
        }
        try {
            handle_action($user);
        } catch (PDOException $error) {
            \ITH\Admin\technical_event('admin_database');
            error_log('ITH admin database operation failed.');
            notice('The operation could not be saved. No changes were confirmed.', 'error');
            redirect(in_array($_GET['page']??'', ['users','password'],true)?$_GET['page']:'dashboard');
        } catch (RuntimeException $error) {
            if (http_response_code()===403) {
                render_header('Access denied',$user);
                echo '<p class="empty-state">You do not have permission to perform this action.</p>';
                render_footer($user);exit;
            }
            notice($error->getMessage(), 'error');
            redirect(in_array($_GET['page'] ?? '', ['dashboard','inbox','redirects','seo','pricing','users','password'], true) ? $_GET['page'] : 'dashboard');
        }
    }

    if (!$user) {
        render_login();
        exit;
    }
    // Before any module or export, restrict temporary-password sessions.
    if (!empty($user['must_change_password']) || ($_GET['page']??null)==='password') {
        render_header('Change password',$user,'password');
        \ITH\Admin\render_account_password($user);
        render_footer($user);
        exit;
    }
    if (($_GET['page'] ?? null)==='inbox' && array_key_exists('message_detail', $_GET)) {
        require_permission($user, 'inbox');
        $message=\ITH\Admin\inbox_message($_GET['message_detail']);
        header('Content-Type: application/json; charset=utf-8');
        if ($message===null) http_response_code(404);
        echo json_encode($message??['error'=>'Message not found.'],JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }
    if (($_GET['page']??null)==='content'&&array_key_exists('text_matches',$_GET)) {
        require_permission($user,'content');
        require_once $privateSrc.'ContentViews.php';
        \ITH\Admin\content_text_endpoint($user,$_GET);
    }
    if (($_GET['page']??null)==='content'&&array_key_exists('draft_status',$_GET)) {
        require_once $privateSrc.'ContentViews.php';
        \ITH\Admin\content_draft_validation_action($user,$_GET,false);
    }
    if (($_GET['page']??null)==='content'&&array_key_exists('publication_status',$_GET)) {
        require_once $privateSrc.'ContentViews.php';
        \ITH\Admin\content_publication_action($user,$_GET,false);
    }
    $export = $_GET['export'] ?? null;
    if ($export==='affiliate-csv') {
        if ($user['role']!=='owner'||!\ITH\Admin\role_allows((string)$user['role'],'affiliate')) {
            \ITH\Admin\audit_access_denied($user,'affiliate');http_response_code(403);render_header('Access denied',$user);echo '<p class="empty-state">Only the account owner may export affiliate reports.</p>';render_footer($user);exit;
        }
        require_once $privateSrc.'AnalyticsDashboard.php';
        \ITH\Admin\export_affiliate_csv($user,$_GET);
    }
    if ($export==='analytics-csv') {
        if ($user['role']!=='owner'||!\ITH\Admin\role_allows((string)$user['role'],'analytics')) {
            \ITH\Admin\audit_access_denied($user,'analytics');http_response_code(403);render_header('Access denied',$user);echo '<p class="empty-state">Only the account owner may export analytics.</p>';render_footer($user);exit;
        }
        require_once $privateSrc.'AnalyticsDashboard.php';
        \ITH\Admin\export_analytics_csv($user,$_GET);
    }
    if (in_array($export,['technical-csv','tasks-csv','github-csv'],true)) {
        if (!\ITH\Admin\role_allows((string)$user['role'],'jobs')) {
            \ITH\Admin\audit_access_denied($user,'jobs');http_response_code(403);render_header('Access denied',$user);echo '<p class="empty-state">You do not have permission to export this module.</p>';render_footer($user);exit;
        }
        require_once $privateSrc.'LogHistory.php';
        if ($export==='github-csv') \ITH\Admin\export_github_history($user,$_GET);
        \ITH\Admin\export_log_history($user,$export==='technical-csv'?'incidents':'tasks',$_GET);
    }
    if ($export === 'consent-csv') {
        require_once $privateSrc.'ConsentLog.php';
        if (!\ITH\Admin\consent_log_can_export($user)) {
            \ITH\Admin\audit_access_denied($user,'consents');
            http_response_code(403);render_header('Access denied',$user);
            echo '<p class="empty-state">You do not have permission to export consent events.</p>';
            render_footer($user);exit;
        }
        \ITH\Admin\export_consent_log($user,$_GET);
    }
    if ($export === 'audit-csv') {
        if (!\ITH\Admin\role_allows((string)$user['role'],'audit')) {
            \ITH\Admin\audit_access_denied($user,'audit');http_response_code(403);render_header('Access denied',$user);echo '<p class="empty-state">You do not have permission to export this module.</p>';render_footer($user);exit;
        }
        \ITH\Admin\export_audit_csv($user,$_GET);
    }
    if ($export === 'seo-pages-csv') {
        if (!\ITH\Admin\role_allows((string)$user['role'],'seo')) {
            \ITH\Admin\audit_access_denied($user,'seo');
            http_response_code(403);
            render_header('Access denied',$user);
            echo '<p class="empty-state">You do not have permission to export this module.</p>';
            render_footer($user);
            exit;
        }
        require_once $privateSrc.'SeoPageExport.php';
        \ITH\Admin\export_seo_pages_csv($user,$_GET);
    }
    if ($export === 'content-csv') {
        if (!\ITH\Admin\role_allows((string)$user['role'],'content')) {
            \ITH\Admin\audit_access_denied($user,'content');
            http_response_code(403);render_header('Access denied',$user);
            echo '<p class="empty-state">You do not have permission to export this module.</p>';
            render_footer($user);exit;
        }
        require_once $privateSrc.'ContentViews.php';
        \ITH\Admin\export_content_csv($user,$_GET);
    }
    if ($export === 'pricing') { require_permission($user,'pricing'); redirect('pricing'); }
    if (is_string($export)) export_registry($user, $export);
    $module = $_GET['page'] ?? 'dashboard';
    if (!is_string($module) || !in_array($module, ['dashboard','analytics','affiliate','inbox','consents','redirects','seo','content','pricing','jobs','backups','users','audit'], true)) {
        http_response_code(404);
        $module = 'dashboard';
    }
    if (in_array($module,['analytics','affiliate'],true) && $user['role'] !== 'owner') {
        \ITH\Admin\audit_access_denied($user,$module);
        http_response_code(403);
        render_header('Access denied', $user);
        echo '<p class="empty-state">Only the account owner may access this reporting module.</p>';
        render_footer($user);
        exit;
    }
    if (!\ITH\Admin\role_allows((string)$user['role'],$module)) {
        \ITH\Admin\audit_access_denied($user,$module);
        http_response_code(403);
        render_header('Access denied',$user);
        echo '<p class="empty-state">You do not have permission to access this module.</p>';
        render_footer($user);exit;
    }
    require_permission($user, $module);
    $titles = [
        'dashboard'=>'Dashboard','analytics'=>'Analytics','affiliate'=>'Affiliate','inbox'=>'Messages','consents'=>'Cookie consent',
        'redirects'=>'301 redirects','seo'=>'SEO manager','content'=>'Content','pricing'=>'Fares','jobs'=>'Automation & logs',
        'backups'=>'Backups','users'=>'Users & access','audit'=>'Audit trail',
    ];
    render_header($titles[$module], $user, $module);
    render_module($module, $user);
    render_footer($user);
} catch (CsrfRejected $error) {
    \ITH\Admin\audit_security(isset($user['id'])?(int)$user['id']:null,'csrf_rejected');
    http_response_code(403);
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Request rejected</title><body><main><h1>Request rejected</h1><p>Your security check could not be completed. Reload the administration page and try again.</p><p><a href="/admin/">Return to administration</a></p></main></body></html>';
} catch (Throwable $error) {
    // Diagnostic metadata only: never log request contents, credentials or exception messages.
    $diagnostic = 'ITH admin controller error: ' . get_class($error) . ' at ' . basename($error->getFile()) . ':' . $error->getLine();
    \ITH\Admin\technical_event('admin_controller');
    error_log($diagnostic);
    $privateLog = dirname(__DIR__, 2) . '/private-admin/controller-errors.log';
    if (!is_link($privateLog) && (!is_file($privateLog) || @filesize($privateLog) < 1_000_000)) {
        @error_log(gmdate('c') . ' ' . $diagnostic . PHP_EOL, 3, $privateLog);
    }
    if (!headers_sent()) http_response_code(503);
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Admin temporarily unavailable</title><body><main style="max-width:40rem;margin:5rem auto;font-family:system-ui"><h1>Administration temporarily unavailable</h1><p>A secure service or database configuration is unavailable. Please check the private setup and server logs.</p></main></body></html>';
}
