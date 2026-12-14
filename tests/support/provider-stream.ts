// Test-only SSE response, consumed by the real Anthropic SDK stream parser.
export function providerStream(output:unknown,truncated=false):Response{
  const text=JSON.stringify(output),middle=Math.floor(text.length/2);
  const events=[
    {type:'message_start',message:{id:'msg_fixture',type:'message',role:'assistant',model:'claude-sonnet-4-6',content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:100,output_tokens:0}}},
    {type:'content_block_start',index:0,content_block:{type:'text',text:''}},
    {type:'content_block_delta',index:0,delta:{type:'text_delta',text:text.slice(0,middle)}},
    ...(!truncated?[
      {type:'content_block_delta',index:0,delta:{type:'text_delta',text:text.slice(middle)}},
      {type:'content_block_stop',index:0},
      {type:'message_delta',delta:{stop_reason:'end_turn',stop_sequence:null},usage:{output_tokens:500}},
      {type:'message_stop'},
    ]:[]),
  ];
  return new Response(events.map(event=>`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(''),{headers:{'Content-Type':'text/event-stream'}});
}
