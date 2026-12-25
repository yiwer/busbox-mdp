import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Text } from '@astryxdesign/core/Text';
import { useApiClient,useSession } from '../api/ApiContext';
import { DEFAULT_WORKSPACES_SEARCH } from './searchParams';

type Ref = {
  origin:'signage'|'mdp';track:string;lang?:string;stopId:string;boardId?:string;shelfId?:string;
  routePatternId?:string;routeStopId?:string;lineId?:string;placementId?:string;editor?:string;filters?:string;
};
type Reply = {location:Ref;locationId:string;returnTo:string;bindingRevision:number};
const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function TransitLanding({raw}:{raw:string}){
  const api=useApiClient();
  const {session}=useSession();
  const navigate=useNavigate();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const params=new URLSearchParams(raw);
    const locationId=params.get('transitLocation')??'';
    const abort=new AbortController();
    async function resolve(){
      if(!valid.test(locationId)||params.getAll('transitLocation').length!==1||[...params.keys()].some(k=>!['transitLocation','track','lang'].includes(k)))throw Error();

      const reply=await api.transit<Reply>({op:'resolve',locationId},abort.signal);
      if(abort.signal.aborted)return;
      const v=reply.location;
      if(reply.locationId!==locationId||!valid.test(v.stopId)||(v.track!=='live'&&!valid.test(v.track)))throw Error();
      const lang=v.lang==='en-US'?'en-US' as const:'zh-CN' as const;
      const track=v.track;
      if(v.origin==='mdp'){
        await navigate({replace:true,to:'/workspaces',search:{...DEFAULT_WORKSPACES_SEARCH,track,lang,selectedId:track,tab:"impact"}});
      }else if(v.editor==='line'&&v.lineId){
        await navigate({replace:true,to:'/lines/$lineId/edit',params:{lineId:v.lineId},search:{track,lang,patternId:v.routePatternId??'',routeStopId:v.routeStopId??'',returnSearch:'handoff:'+locationId}});
      }else{
        await navigate({replace:true,to:'/stops/$stopId/edit',params:{stopId:v.stopId},search:{track,lang,returnSearch:'handoff:'+locationId}});
      }
    }
    void resolve().catch(()=>{if(!abort.signal.aborted)setFailed(true)});
    return ()=>abort.abort();
  },[raw,api,session.tenantId,session.sub,navigate]);
  return <Text>{failed?'原定位已过期或无法访问，请在原应用重新选择。':'正在核对原轨道与访问权限…'}</Text>
}

export function useReturnLocation(marker:string,track:string){
  const api=useApiClient();
  return ()=>{
    if(!marker.startsWith('handoff:'))return false;
    const locationId=marker.slice(8);
    void api.transit<Reply>({op:'return',locationId}).then(reply=>{
      if(!valid.test(locationId)||reply.locationId!==locationId||reply.location.track!==track||reply.location.origin!=='signage')throw Error();
      window.location.assign(reply.returnTo);
    }).catch(()=>window.alert('无法恢复原位置，请在原应用重新选择。'));
    return true;
  }
}
