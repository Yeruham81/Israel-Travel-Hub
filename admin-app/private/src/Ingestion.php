<?php
declare(strict_types=1);
namespace ITH\Admin;

/** Trusted server-side input only; never expose this as a public endpoint. */
function record_enquiry(array $validated, string $subject, string $messageBody, string $deliveryStatus): bool {
    $id = $validated['requestId'] ?? '';
    $request = $validated['request'] ?? null;
    $kind = is_array($request) ? ($request['kind'] ?? '') : '';
    $fields = is_array($request) ? ($request['fields'] ?? []) : [];
    if (!is_string($id) || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iD', $id)) return false;
    if (!in_array($kind, ['contact','transfer','driver','shore'], true) || !is_array($fields)) return false;
    if (!in_array($deliveryStatus, ['pending','accepted'], true)) return false;
    $name = $fields['name'] ?? '';
    $email = $fields['email'] ?? '';
    if (!is_string($name) || !is_string($email)) return false;
    $name = trim($name); $email = trim($email);
    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) return false;
    if (safe_length($name) > 120 || safe_length($email) > 254 || safe_length($subject) > 160 || strlen($messageBody) > 60000) return false;
    $path = $validated['sourcePath'] ?? null;
    if ($path !== null && (!is_string($path) || strlen($path) > 500 || !preg_match('~^/(?!/)[A-Za-z0-9/_-]*$~D', $path))) $path = null;
    $sourceTitle = $validated['sourceTitle'] ?? null;
    if ($sourceTitle !== null && (!is_string($sourceTitle) || safe_length($sourceTitle) > 300)) $sourceTitle = null;
    $savedRequest = ['kind'=>$kind, 'fields'=>$fields];
    if ($kind === 'shore' && in_array($request['portId'] ?? '', ['haifa','ashdod'], true)) $savedRequest['portId'] = $request['portId'];
    $archive = ['requestId'=>$id,'sourcePath'=>$path,'sourceTitle'=>$sourceTitle,'request'=>$savedRequest];
    try {
        $q = db()->prepare(
            'INSERT INTO admin_enquiries (request_id,kind,name,email,subject,body,source_path,source_title,payload_json,delivery_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE request_id = request_id'
        );
        $q->execute([$id,$kind,$name,$email,$subject,$messageBody,$path,$sourceTitle,
            json_encode($archive, JSON_THROW_ON_ERROR),$deliveryStatus]);
        return true;
    } catch (\Throwable $error) {
        error_log('ITH admin inbox write failed; existing email delivery remains authoritative.');
        return false;
    }
}

/** Compatibility with the existing accepted-only recorder. */
function record_accepted_enquiry(array $validated, string $subject, string $messageBody): bool {
    return record_enquiry($validated, $subject, $messageBody, 'accepted');
}

/** A provider acceptance is not proof of inbox receipt. Never regress it. */
function record_enquiry_delivery(string $id, array $result): void {
    $codes = ['BREVO_RUNTIME','BREVO_TIMEOUT','BREVO_NETWORK','BREVO_REDIRECT','BREVO_UNAUTHORIZED',
        'BREVO_FORBIDDEN','BREVO_RATE_LIMIT','BREVO_PROVIDER','BREVO_REJECTED','BREVO_SENDER','BREVO_RESPONSE'];
    $status = ($result['accepted'] ?? false) === true ? 'accepted' :
        (in_array($result['error'] ?? '', $codes, true) ? $result['error'] : 'unconfirmed');
    try {
        db()->prepare("UPDATE admin_enquiries SET delivery_status = ? WHERE request_id = ? AND delivery_status <> 'accepted'")
            ->execute([$status,$id]);
    } catch (\Throwable $error) {
        technical_event('inbox_delivery_update');
        error_log('ITH admin inbox delivery update failed; existing email delivery remains authoritative.');
    }
}

/**
 * Call inside the existing PHP quote ledger lock, AFTER validation and rate
 * limits but BEFORE Brevo. Archive faults must not cancel or repeat an email.
 * Preserve the original provider result and exception semantics exactly.
 */
function send_with_enquiry_archive(array $validated, array $draft, callable $sender, string $apiKey): array {
    $stored = false;
    try {
        $stored = record_enquiry($validated, $draft['subject'], $draft['text'], 'pending');
        if (!$stored) { technical_event('inbox_storage');error_log('ITH quote archive could not record validated message; email delivery continues.'); }
    } catch (\Throwable $error) {
        technical_event('inbox_storage');
        error_log('ITH quote archive unavailable; email delivery continues.');
    }
    try {
        $result = $sender($draft, $apiKey);
    } catch (\Throwable $error) {
        technical_event('brevo_unconfirmed');
        if ($stored) record_enquiry_delivery($validated['requestId'], []);
        throw $error;
    }
    if (is_array($result)) {
        try { require_once __DIR__.'/TechnicalLog.php';$code=technical_brevo_code($result);if ($code!==null) technical_event($code); } catch (\Throwable $ignored) {}
    }
    if ($stored) record_enquiry_delivery($validated['requestId'], $result);
    return $result;
}
