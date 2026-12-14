export function parseJson(text:string):unknown|null{
  const start=text.indexOf('{'),end=text.lastIndexOf('}');if(start<0||end<start)return null;
  try{return JSON.parse(text.slice(start,end+1));}catch{return null;}
}
