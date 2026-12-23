// A fresh host per check. No file descriptors, arguments, host environment or filesystem.
export function host(){
  let memory
  const view=()=>new DataView(memory.buffer)
  const write=(p,n)=>view().setUint32(p,n,true)
  const empty=(a,b)=>{write(a,0);write(b,0);return 0}
  const denied=()=>8 // BADF
  // Same budget as antt_terms::STACK_BYTES on this Foundation build.
  const env = new TextEncoder().encode("ANTT_STACK_KIB=900\0")
  const wasi={
    args_get:()=>0, args_sizes_get:empty,
    environ_sizes_get(count,size){ write(count,1);write(size,env.length);return 0 },
    environ_get(list,buf){ write(list,buf);new Uint8Array(memory.buffer,buf,env.length).set(env);return 0 },
    clock_time_get(id,precision,out){
      const ms=id===0?Date.now():performance.now()
      view().setBigUint64(out,BigInt(Math.trunc(ms*1e6)),true)
      return 0
    },
    random_get(ptr,n){
      for(let i=0;i<n;i+=65536)
        crypto.getRandomValues(new Uint8Array(memory.buffer,ptr+i,Math.min(65536,n-i)))
      return 0
    },
    proc_exit(){throw Error("Checker stopped")},
    fd_prestat_get:denied,fd_prestat_dir_name:denied,fd_close:denied,
    fd_fdstat_get:denied,fd_read:denied,fd_seek:denied,fd_write:denied,
    fd_readdir:denied,path_create_directory:denied,path_link:denied,
    path_readlink:denied,path_remove_directory:denied,path_rename:denied,
    path_unlink_file:denied,poll_oneoff:()=>52,sched_yield:()=>0,
    fd_filestat_get:denied,path_open:denied,path_filestat_get:denied
  }
  return {imports:{wasi_snapshot_preview1:wasi},attach(m){memory=m}}
}
