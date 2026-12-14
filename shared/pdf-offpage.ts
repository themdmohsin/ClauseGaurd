// PDF.js may omit clipped text from getTextContent(). Inspect its display list too.
type Matrix=[number,number,number,number,number,number];
type Glyph={unicode?:string;width?:number;isSpace?:boolean};
const identity=():Matrix=>[1,0,0,1,0,0];
const multiply=(a:Matrix,b:Matrix):Matrix=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const point=(m:Matrix,x:number,y:number)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
export function offPageText(list:{fnArray:number[];argsArray:unknown[]},ops:Record<string,number>,viewport:{transform:number[];width:number;height:number}){
  let state={ctm:identity(),tm:identity(),line:identity(),size:0,hscale:1,charSpace:0,wordSpace:0,leading:0};
  const stack:typeof state[]=[];const found:{text:string;fontSizePt:number;x:number;y:number;h:number}[]=[];
  function move(x:number,y:number){state.line=[...state.line];state.line[4]+=state.line[0]*x+state.line[2]*y;state.line[5]+=state.line[1]*x+state.line[3]*y;state.tm=[...state.line];}
  for(let i=0;i<list.fnArray.length;i++){
    const op=list.fnArray[i],a=(list.argsArray[i]??[]) as unknown[];
    if(op===ops.save)stack.push({...state,ctm:[...state.ctm],tm:[...state.tm],line:[...state.line]});
    else if(op===ops.restore){const previous=stack.pop();if(previous)state=previous;}
    else if(op===ops.transform){const values=typeof a[0]==='object'?Array.from(a[0] as ArrayLike<number>):a as number[];if(values.length===6)state.ctm=multiply(state.ctm,values as Matrix);}
    else if(op===ops.beginText){state.tm=identity();state.line=identity();}
    else if(op===ops.setTextMatrix){const v=typeof a[0]==='object'?Array.from(a[0] as ArrayLike<number>):a as number[];if(v.length===6){state.tm=[...v] as Matrix;state.line=[...v] as Matrix;}}
    else if(op===ops.setFont)state.size=Math.abs(Number(a[1]));
    else if(op===ops.setHScale)state.hscale=Number(a[0])/100;
    else if(op===ops.setCharSpacing)state.charSpace=Number(a[0]);
    else if(op===ops.setWordSpacing)state.wordSpace=Number(a[0]);
    else if(op===ops.setLeading)state.leading=Number(a[0]);
    else if(op===ops.moveText)move(Number(a[0]),Number(a[1]));
    else if(op===ops.setLeadingMoveText){state.leading=-Number(a[1]);move(Number(a[0]),Number(a[1]));}
    else if(op===ops.nextLine)move(0,-state.leading);
    else if(op===ops.showText){
      const glyphs=a[0] as (Glyph|number)[];if(!Array.isArray(glyphs)||!state.size)continue;
      const text=glyphs.map(g=>typeof g==='number'?'':g.unicode??'').join('');
      const width=glyphs.reduce<number>((n,g)=>n+(typeof g==='number'?-g*state.size/1000:(g.width??0)*state.size/1000+state.charSpace+(g.isSpace?state.wordSpace:0)),0)*state.hscale;
      const m=multiply(viewport.transform as Matrix,multiply(state.ctm,state.tm));
      const corners=[point(m,0,-state.size*.25),point(m,width,-state.size*.25),point(m,0,state.size),point(m,width,state.size)];
      const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
      if(text.trim().length>=3&&(right<=0||bottom<=0||left>=viewport.width||top>=viewport.height))found.push({text,fontSizePt:state.size,x:left,y:top,h:bottom-top});
      state.tm[4]+=state.tm[0]*width;state.tm[5]+=state.tm[1]*width;
    }
  }
  return found;
}

