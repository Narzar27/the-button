import { Component, ElementRef, OnDestroy, AfterViewInit, inject } from '@angular/core';
import { SupabaseService } from '../../services/supabase.service';
import { ClickLimitService } from '../../services/click-limit.service';
import { AnonIdentityService } from '../../services/anon-identity.service';

@Component({
  standalone: true,
  selector: 'app-dilemma',
  template: '<link rel="stylesheet" href="/dilemma/style.css"><main class="ev">Opening Eggville…</main>'
})
export class PlayComponent implements AfterViewInit, OnDestroy {
  private db = inject(SupabaseService);
  private limit = inject(ClickLimitService);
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
      const available=()=>this.limit.remainingFree()>0 || this.limit.isUnlimited();
      this.teardown=game.launch(target,{
        base:'/dilemma/', live:true,
        hint:()=>available() ? 'Uses 1 free egg tap - No paid clicks' : 'Free reveal - Daily taps used up',
        vote:async (episode:number, choice:string)=>{
          const {data,error}=await this.db.client.rpc('eggville_vote',{episode_id:episode,device:this.identity.anonId(),option_id:choice});
          if(error||!data)throw error;
          return data;
        },
        tap:async()=>{
          if(!available() || !this.db.egg())return 'Free reveal - No global tap used.';
          await this.db.incrementEgg();
          await this.limit.registerClick(true);
          this.db.egg.update(e=>e?{...e,current_clicks:e.current_clicks+1}:e);
          return '+1 global egg tap - '+this.limit.remainingFree()+' free taps left today';
        }
      });
    }catch{target.textContent='Could not load the story. Refresh to try again.'}
  }
  ngOnDestroy(){this.destroyed=true;this.teardown?.();}
}
