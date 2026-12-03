<?php
declare(strict_types=1);
namespace ITH\Admin;

/** The existing Brevo account/key may be reused, but only an explicitly
 * configured verified sender is used. Never use a visitor's email as sender. */
function notification_mail_config(array $cfg): ?array {
    $key=$cfg['notification_brevo_api_key']??null;
    $sender=$cfg['notification_sender_email']??null;
    if (!is_string($key)||$key===''||strlen($key)>512||preg_match('/[\x00-\x20\x7f]/',$key)
        ||!is_string($sender)||strlen($sender)>254||!filter_var($sender,FILTER_VALIDATE_EMAIL)) return null;
    return ['key'=>$key,'sender'=>$sender];
}
function notification_mail_payload(array $cfg,string $recipient,string $subject,string $body): ?array {
    $mail=notification_mail_config($cfg);
    if ($mail===null||strlen($recipient)>254||!filter_var($recipient,FILTER_VALIDATE_EMAIL)
        ||$subject===''||strlen($subject)>180||preg_match('/[\x00-\x1f\x7f]/',$subject)
        ||$body===''||strlen($body)>40000) return null;
    return ['sender'=>['email'=>$mail['sender'],'name'=>'Israel Taxi & Travel'],
        'to'=>[['email'=>$recipient]],'subject'=>$subject,'textContent'=>$body];
}
/** No raw response, credentials, recipient or provider message ID in result. */
function notification_mail_result(int $http,?string $response,bool $transportFailed=false): string {
    if ($transportFailed) return 'unconfirmed';
    if ($http===201&&is_string($response)) {
        try { $r=json_decode($response,true,8,JSON_THROW_ON_ERROR); }
        catch (\Throwable $e) { return 'unconfirmed'; }
        return is_array($r)&&is_string($r['messageId']??null)&&trim($r['messageId'])!==''?'accepted':'unconfirmed';
    }
    return match(true) {
        $http===401||$http===403=>'authorization',
        $http===429=>'rate_limit',
        $http>=400&&$http<500=>'rejected',
        default=>'unconfirmed',
    };
}
function notification_mail_send(array $cfg,string $recipient,string $subject,string $body): string {
    $payload=notification_mail_payload($cfg,$recipient,$subject,$body);
    if ($payload===null||!function_exists('curl_init')) return 'configuration';
    $mail=notification_mail_config($cfg);$ch=curl_init('https://api.brevo.com/v3/smtp/email');
    if ($ch===false) return 'configuration';
    $response='';$result='unconfirmed';
    try {
        $json=json_encode($payload,JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
        curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>$json,
            CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>10,CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
            CURLOPT_HTTPHEADER=>['accept: application/json','content-type: application/json','api-key: '.$mail['key']],
            CURLOPT_WRITEFUNCTION=>static function($ch,string $part) use (&$response): int {
                if (strlen($response)+strlen($part)>16384) return 0;
                $response.=$part;return strlen($part);
            }]);
        $ok=curl_exec($ch);
        $result=notification_mail_result((int)curl_getinfo($ch,CURLINFO_HTTP_CODE),$response,$ok===false||curl_errno($ch)!==0);
    } catch (\Throwable $e) { $result='unconfirmed'; }
    finally { curl_close($ch); }
    return $result;
}
