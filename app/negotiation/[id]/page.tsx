import type{Metadata}from'next';
import RoomClient from'./room-client';
export const metadata:Metadata={title:'ClauseGuard · Two-party negotiation',referrer:'no-referrer',robots:{index:false,follow:false}};
export default async function RoomPage({params}:{params:Promise<{id:string}>}){return <RoomClient id={(await params).id}/>;}
