import { PlayComponent } from '../play/play.component';
import {
  Component, inject, signal, computed, effect, OnInit, OnDestroy, PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SupabaseService, LeaderboardEntry } from '../../services/supabase.service';
import { ClickLimitService } from '../../services/click-limit.service';
import { PerksService } from '../../services/perks.service';
import { AuthService } from '../../services/auth.service';
import { PaddleService } from '../../services/paddle.service';
import { environment } from '../../../environments/environment';
import { AuthModalComponent } from '../../components/auth-modal/auth-modal.component';
import { EggComponent } from '../../components/egg/egg.component';

interface Floater { id: number; x: number; y: number; }
interface Particle { id: number; x: number; y: number; tx: string; ty: string; rot: string; color: string; size: number; dur: number; }

let floaterId = 0;
let particleId = 0;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [PlayComponent, RouterLink, AuthModalComponent, EggComponent, DecimalPipe],
  styleUrl: './home.component.css',
  templateUrl: './home.component.html',
  host: { '[class.golden-cursor]': 'perks.hasGoldenCursor()' },
})
export class HomeComponent implements OnInit, OnDestroy {
  private platformId = inject(PLATFORM_ID);
  readonly supabase = inject(SupabaseService);
  readonly clickLimit = inject(ClickLimitService);
  readonly perks = inject(PerksService);
  readonly auth = inject(AuthService);
  private paddle = inject(PaddleService);

  readonly showAuthModal = signal(false);
  readonly showShareToast = signal(false);
  readonly eggNames = signal<string[]>([]);

  /** Everyone's purchased names + the local buyer's (instant, pre-sync) */
  readonly allEggNames = computed(() => {
    const names = [...this.eggNames()];
    const mine = this.perks.eggName();
    if (mine && !names.includes(mine)) names.push(mine);
    return names;
  });
  readonly wiggling = signal(false);
  readonly cracking = signal(false);
  readonly toast = signal<string | null>(null);
  readonly floaters = signal<Floater[]>([]);
  readonly particles = signal<Particle[]>([]);
  readonly myClicks = signal(0);
  /** Session-only — gates the "Click me!" hint, independent of lifetime totals */
  readonly hasClickedThisSession = signal(false);

  readonly leaderboardPreview = signal<LeaderboardEntry[]>([]);
  readonly loadingLeaderboard = signal(true);
  readonly buyingNameOnEgg = signal(false);

  private wiggleTimer: any;
  private crackTimer: any;
  private toastTimer: any;

  readonly formattedGlobal = computed(() => this.formatNumber(this.supabase.globalClicks()));

  constructor() {
    // Seed "My Clicks" from the signed-in user's real lifetime total, once known —
    // otherwise it always reads 0 after a refresh even though the server remembers.
    effect(() => {
      const user = this.supabase.currentUser();
      if (user) {
        this.supabase.getUserTotalClicks(user.id)
          .then(total => this.myClicks.set(total))
          .catch(() => {});
      }
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.supabase.getEggNames()
        .then(names => this.eggNames.set(names))
        .catch(() => {});

      this.supabase.getLeaderboard()
        .then(entries => this.leaderboardPreview.set(entries.slice(0, 5)))
        .catch(() => {})
        .finally(() => this.loadingLeaderboard.set(false));
    }
  }
  ngOnDestroy(): void {
    clearTimeout(this.wiggleTimer);
    clearTimeout(this.crackTimer);
    clearTimeout(this.toastTimer);
  }

  readonly busy = signal(false);
  async onEggClick(event: MouseEvent, story: PlayComponent): Promise<void> {
    if (this.busy()) return;
    const bonus = story.pending();
    const free = this.clickLimit.isUnlimited() || this.clickLimit.remainingFree() > 0;
    if (!this.supabase.egg() || (bonus ? !free : !this.clickLimit.canClick())) {
      if (bonus) story.reveal('Free reveal · No clicks spent');
      else this.showToast('No taps available right now.');
      return;
    }
    this.busy.set(true);
    try {
      await this.supabase.incrementEgg();
      const recorded = await this.clickLimit.registerClick(bonus);
      this.supabase.egg.update(e => e ? {...e, current_clicks:e.current_clicks+1} : e);
      if (recorded) this.myClicks.update(n => n + 1);
      this.hasClickedThisSession.set(true);
      if (bonus) story.reveal('+1 global egg tap');
      this.animateTap(event.clientX,event.clientY);
    } catch {
      if (bonus) story.reveal('Bonus revealed · Egg tap could not be confirmed.');
      else this.showToast('Could not confirm this tap. Check your connection.');
    } finally {
      this.busy.set(false);
    }
  }

  private animateTap(x: number, y: number) {
    // Animate
    this.wiggling.set(true);
    this.cracking.set(true);
    clearTimeout(this.wiggleTimer);
    clearTimeout(this.crackTimer);
    this.wiggleTimer = setTimeout(() => this.wiggling.set(false), 400);
    this.crackTimer = setTimeout(() => this.cracking.set(false), 300);

    this.spawnFloater(x, y);
    this.spawnParticles(x, y);

  }

  private spawnFloater(x: number, y: number): void {
    const f: Floater = { id: ++floaterId, x: x + (Math.random() - 0.5) * 30, y };
    this.floaters.update(arr => [...arr, f]);
    setTimeout(() => this.floaters.update(arr => arr.filter(fl => fl.id !== f.id)), 900);
  }

  private spawnParticles(x: number, y: number): void {
    const colors = this.perks.hasGoldenCursor()
      ? ['#FFD700', '#FFC300', '#FFF3B0', '#FFE066'] // golden cursor perk: pure gold sparkles
      : ['#FFD93D', '#FF9F1C', '#FF6B6B', '#FFF8DC'];
    const pts: Particle[] = Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 40 + Math.random() * 60;
      return {
        id: ++particleId,
        x, y,
        tx: (Math.cos(angle) * dist) + 'px',
        ty: (Math.sin(angle) * dist) + 'px',
        rot: ((Math.random() - 0.5) * 360) + 'deg',
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 6 + Math.random() * 8,
        dur: 0.4 + Math.random() * 0.3,
      };
    });
    this.particles.update(arr => [...arr, ...pts]);
    setTimeout(() => {
      const ids = new Set(pts.map(p => p.id));
      this.particles.update(arr => arr.filter(p => !ids.has(p.id)));
    }, 800);
  }

  private showToast(msg: string): void {
    this.toast.set(msg);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2500);
  }

  formatNumber(n: number): string {
    if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(3) + 'B';
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
    return n.toLocaleString('en-US');
  }

  async share(): Promise<void> {
    const count = this.formatNumber(this.supabase.globalClicks());
    const url = 'https://the-button-pink.vercel.app';
    const text = `🥚 The world's most clicked egg has been tapped ${count} times. Join and set the world record! ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'The Egg 🥚', text, url });
      } else {
        await navigator.clipboard.writeText(text);
        this.showShareToast.set(true);
        setTimeout(() => this.showShareToast.set(false), 2000);
      }
    } catch {}
  }

  async buyNameOnEgg(): Promise<void> {
    let extra: Record<string, string> | undefined;
    if (!this.auth.isSignedIn()) {
      const name = window.prompt('What name should scroll across the egg?')?.trim();
      if (!name) return;
      extra = { eggName: name.slice(0, 40) };
    }
    this.buyingNameOnEgg.set(true);
    try {
      await this.paddle.openCheckout(environment.paddle.prices.nameOnEgg, extra);
    } finally {
      this.buyingNameOnEgg.set(false);
    }
  }

  trackFloater(_: number, f: Floater) { return f.id; }

  isCurrentUser(id: string): boolean {
    return this.supabase.currentUser()?.id === id;
  }

  rankLabel(i: number): string {
    if (i === 0) return '🥇';
    if (i === 1) return '🥈';
    if (i === 2) return '🥉';
    return `#${i + 1}`;
  }
  trackParticle(_: number, p: Particle) { return p.id; }
}
