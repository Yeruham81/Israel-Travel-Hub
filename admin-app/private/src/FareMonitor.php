<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/FarePublish.php';
require_once __DIR__.'/Operations.php';

const FARE_PUBLICATION_GRACE=1800;

/** Latest successful source save, not a draft or an assumed deployment. */
function fare_last_saves(): array {
    $rows=query_all("SELECT a.item_id,a.occurred_at,a.details_json,u.username,u.full_name
        FROM admin_audit a
        JOIN (SELECT MAX(id) AS id FROM admin_audit WHERE module='pricing' AND action='fare_saved' GROUP BY item_id) last_save ON last_save.id=a.id
        LEFT JOIN admin_users u ON u.id=a.actor_id");
    $result=[];
    $catalog=airport_starting_fare_registry();
    foreach($rows as $row) {
        $id=(string)$row['item_id'];
        if(!isset($catalog[$id])) continue;
        try {$data=json_decode((string)$row['details_json'],true,8,JSON_THROW_ON_ERROR);}
        catch (\Throwable $e) {continue;}
        if(!is_array($data)||!is_int($data['new_amount']??null)||$data['new_amount']<100||$data['new_amount']>15000
            ||!is_string($data['commit']??null)||!preg_match('/^[a-f0-9]{40}$/D',$data['commit'])) continue;
        $result[$id]=['amount'=>$data['new_amount'],'commit'=>$data['commit'],'at'=>$row['occurred_at'],
            'by'=>trim((string)$row['full_name'])!==''?(string)$row['full_name']:(string)($row['username']??'Unknown')];
    }
    return $result;
}

/** Only an exact main push validation run can establish validation failure.
 * A deployment workflow_run head SHA need not identify its uploaded target. */
function fare_validation_run(string $commit,array $github): ?array {
    if(($github['connected']??false)!==true||($github['stale']??false)===true) return null;
    $best=null;
    foreach($github['runs']??[] as $run) {
        if(($run['head_sha']??null)!==$commit||($run['file']??null)!=='full-project-validation.yml'
            ||($run['branch']??null)!=='main'||($run['event']??null)!=='push') continue;
        if($best===null||[$run['id'],$run['attempt']]>[$best['id'],$best['attempt']]) $best=$run;
    }
    return $best;
}

function fare_publication_state(?array $snapshot,string $id,?array $save,array $github,int $now): array {
    $out=static fn(string $state,string $label,?array $run=null)=>['state'=>$state,'label'=>$label,'run'=>$run];
    $public=($snapshot['public_status']??null)==='verified'&&!empty($snapshot['public_verified_at']);
    $publicFailed=($snapshot['public_status']??null)==='failed';
    if($save===null) {
        if($public) return $out('published','Published');
        if($publicFailed) return $out('failed','Public verification failed');
        return $out('unknown','Unverified');
    }
    $at=strtotime((string)$save['at'].' UTC');
    $verifiedAt=$snapshot===null?false:strtotime($snapshot['verified_at']);
    if($at!==false&&$verifiedAt!==false&&$verifiedAt>=$at&&($snapshot['amounts'][$id]??null)===$save['amount']) {
        if($public) return $out('published','Published');
        if($publicFailed) return $out('failed','Public verification failed');
        return $now-$at>FARE_PUBLICATION_GRACE?$out('overdue','Public verification overdue'):$out('pending','Awaiting public verification');
    }
    // A different later verified snapshot may include an independent edit or rollback.
    // Do not call it an ongoing deployment or pretend to know its author.
    if($at!==false&&$verifiedAt!==false&&$verifiedAt>$at&&($snapshot['amounts'][$id]??null)!==$save['amount'])
        return $out('different',$public?'Different published fare':'Different origin fare');
    $deployment=$github['fare_deploy']??null;
    $deployMatches=is_array($deployment)&&($deployment['commit']??null)===$save['commit'];
    if($deployMatches&&($github['connected']??false)===true&&($github['stale']??false)!==true) {
        foreach($github['runs']??[] as $candidate) {
            if(($candidate['id']??null)!==$deployment['id']||($candidate['attempt']??null)!==$deployment['attempt']
                ||($candidate['file']??null)!=='deploy-hostinger-premium.yml'||($candidate['branch']??null)!=='main') continue;
            if(in_array($candidate['status'],['failure','timed_out','startup_failure','cancelled','action_required'],true))
                return $out('failed','Deployment failed or stopped',$candidate);
        }
    }
    if($deployMatches&&$at!==false&&$now-$at<=FARE_PUBLICATION_GRACE) return $out('pending','Deploying');
    $run=fare_validation_run($save['commit'],$github);
    if($run!==null) {
        if(in_array($run['status'],['failure','timed_out','startup_failure','cancelled','action_required'],true)) return $out('failed','Validation failed or stopped',$run);
        if(in_array($run['status'],['queued','in_progress','requested','waiting','pending'],true)&&$at!==false&&$now-$at<=FARE_PUBLICATION_GRACE)
            return $out('pending','Validating',$run);
    }
    if($at!==false&&$now-$at>FARE_PUBLICATION_GRACE) return $out('overdue','Not yet verified — overdue',$run);
    return $out('pending',$run!==null&&$run['status']==='success'?'Awaiting deployment':'Not yet verified',$run);
}

function fare_publication_summary(?array $snapshot,array $last,array $github,int $now): array {
    $counts=array_fill_keys(['published','unknown','pending','failed','overdue','different'],0);
    foreach(airport_starting_fare_registry() as $id=>$rate) {
        $state=fare_publication_state($snapshot,$id,$last[$id]??null,$github,$now);
        $counts[$state['state']]++;
    }
    $status=$counts['failed']?'failed':(($counts['overdue']||$counts['different'])?'warning':($counts['pending']?'running':($counts['unknown']?'unknown':'healthy')));
    $note=$counts['failed'].' publication failed/stopped; '.$counts['overdue'].' overdue; '.$counts['different'].' different published fare(s); '.$counts['pending'].' pending; '.$counts['unknown'].' unverified.';
    return ['status'=>$status,'note'=>$note,'counts'=>$counts];
}

function fare_monitor_summary(array $github,int $now): array {
    try {$github['fare_deploy']=fare_deployment_info();return fare_publication_summary(fare_deployed_snapshot(),fare_last_saves(),$github,$now);}
    catch (\Throwable $e) {return ['status'=>'unknown','note'=>'Fare publication status unavailable.','counts'=>[]];}
}
