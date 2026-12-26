import { Component, signal, input, ElementRef, OnDestroy, AfterViewInit, inject } from '@angular/core';
import { SupabaseService } from '../../services/supabase.service';

import { AnonIdentityService } from '../../services/anon-identity.service';

@Component({
  standalone: true,
  selector: 'app-dilemma',
  template: '<link rel="stylesheet" href="/dilemma/style.css"><main class="ev">Opening Eggville…</main>'
})
export class PlayComponent implements AfterViewInit, OnDestroy {
  private db = inject(SupabaseService);
  readonly pending = signal(false);
  readonly locked = input(false);
  private unlock?: (message:string)=>void;
  reveal(message:string) { this.unlock?.(message); }
  private identity = inject(AnonIdentityService);
  private host = inject(ElementRef);
  private teardown?: () => void;
  private destroyed=false;
  async ngAfterViewInit() {
    const path='/dilemma/game.js';
    const target=this.host.nativeElement.querySelector('main');
    try {
      const game=await import(/* @vite-ignore */ path);
      if(this.destroyed) return;

      this.teardown=game.launch(target,{
        base:'/dilemma/', live:true,
        locked:()=>this.locked(),
        onReward:(unlock?: (message:string)=>void)=>{
          this.unlock=unlock;
          this.pending.set(!!unlock);
        },
        vote:async (episode:number, choice:string)=>{
          const {data,error}=await this.db.client.rpc('eggville_vote',{episode_id:episode,device:this.identity.anonId(),option_id:choice});
          if(error||!data)throw error;
          return data;
        },
      });
    }catch{target.textContent='Could not load the story. Refresh to try again.'}
  }
  ngOnDestroy(){this.destroyed=true;this.teardown?.();}
}
