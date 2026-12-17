<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

const MESSAGE_DELIVERY_FALLBACK = 'reservations@israel-taxi.com';

function message_delivery_state_path(): string {
    return dirname(__DIR__).'/message-delivery-recipients.json';
}

/** Only valid, distinct envelope recipients are accepted; never change the sender. */
function message_delivery_validate(mixed $input): array {
    if (is_string($input)) {
        if (strlen($input)>2550) throw new RuntimeException('Enter up to 10 valid email addresses.');
        $input=explode(',',$input);
    }
    if (!is_array($input)||!array_is_list($input)||count($input)<1||count($input)>10)
        throw new RuntimeException('Enter between 1 and 10 email addresses.');
    $result=[];$seen=[];
    foreach ($input as $value) {
        if (!is_string($value)) throw new RuntimeException('Enter valid email addresses.');
        $email=trim($value);
        if (strlen($email)>254||!filter_var($email,FILTER_VALIDATE_EMAIL)||preg_match('/[\r\n]/',$value))
            throw new RuntimeException('Enter valid email addresses separated by commas.');
        $key=strtolower($email);
        if (!isset($seen[$key])) { $seen[$key]=true;$result[]=$email; }
    }
    return $result;
}

function message_delivery_read(?string $file=null): array {
    $file=$file??message_delivery_state_path();
    $fallback=['recipients'=>[MESSAGE_DELIVERY_FALLBACK],'configured'=>false];
    if (is_link($file)||!is_file($file)) return $fallback;
    try {
        $raw=@file_get_contents($file,false,null,0,8193);
        if (!is_string($raw)||strlen($raw)>8192) return $fallback;
        $data=json_decode($raw,true,8,JSON_THROW_ON_ERROR);
        if (!is_array($data)) return $fallback;
        return ['recipients'=>message_delivery_validate($data['recipients']??null),'configured'=>true];
    } catch (\Throwable $e) { return $fallback; }
}

function message_delivery_brevo_recipients(?string $file=null): array {
    return array_map(static fn(string $email): array => ['email'=>$email],message_delivery_read($file)['recipients']);
}

/** Same-directory atomic replacement, preserving a complete list for concurrent mail sends. */
function message_delivery_write_state(array $recipients, ?string $file=null): void {
    $recipients=message_delivery_validate($recipients);
    $file=$file??message_delivery_state_path();
    if (is_link($file)||(!is_file($file)&&file_exists($file))) throw new RuntimeException('Email delivery settings are unavailable.');
    $json=json_encode(['recipients'=>$recipients],JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES)."\n";
    $tmp=@tempnam(dirname($file),'.message-delivery-');
    if ($tmp===false) throw new RuntimeException('Unable to save email delivery settings.');
    try {
        if (!@chmod($tmp,0600)||@file_put_contents($tmp,$json,LOCK_EX)!==strlen($json)||!@rename($tmp,$file))
            throw new RuntimeException('Unable to save email delivery settings.');
    } finally { if (is_file($tmp)) @unlink($tmp); }
}

function message_delivery_can_edit(array $user): bool {
    return ($user['role']??'')==='owner';
}

function message_delivery_bridge_ready(): bool {
    $path=dirname(__DIR__,2).'/public_html/api/_internal/quote.php';
    if (is_link($path)||!is_file($path)) return false;
    $source=@file_get_contents($path);
    return is_string($source)&&str_contains($source,'ITH_MESSAGE_DELIVERY_RECIPIENTS_V1');
}

/** The manually maintained endpoint is patched only at this exact reviewed block. */
function message_delivery_patch_quote(string $source): string {
    $old=<<<'PHP'
    $email = 'reservations@israel-taxi.com';
    $payload = [
      'sender' => ['email'=>$email, 'name'=>$draft['senderName']],
      'to' => [['email'=>$email]],
PHP;
    $new=<<<'PHP'
    $email = 'reservations@israel-taxi.com';
    // ITH_MESSAGE_DELIVERY_RECIPIENTS_V1
    $recipients = [['email'=>$email]];
    try {
        $settings = dirname(__DIR__,3).'/private-admin/src/MessageDelivery.php';
        if (is_file($settings)) {
            require_once $settings;
            $recipients = \ITH\Admin\message_delivery_brevo_recipients();
        }
    } catch (Throwable $e) {
        error_log('ITH message recipient settings unavailable; using default recipient.');
    }
    $payload = [
      'sender' => ['email'=>$email, 'name'=>$draft['senderName']],
      'to' => $recipients,
PHP;
    if (substr_count($source,$new)===1&&substr_count($source,'ITH_MESSAGE_DELIVERY_RECIPIENTS_V1')===1) return $source;
    if (str_contains($source,'ITH_MESSAGE_DELIVERY_RECIPIENTS_V1')||substr_count($source,$old)!==1)
        throw new RuntimeException('Unexpected quote delivery source; no changes made.');
    return str_replace($old,$new,$source);
}
