import { useState, lazy, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

const AdminTwitter = lazy(() => import('./AdminTwitter'));
const AdminTelegram = lazy(() => import('./AdminTelegram'));

type Platform = 'twitter' | 'telegram';

export default function AdminSocialMedia() {
  const [platform, setPlatform] = useState<Platform>('twitter');

  return (
    <div className="space-y-6">
      {/* Platform selector */}
      <div className="flex gap-2 border-b border-border/30 pb-3">
        <Button
          variant={platform === 'twitter' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setPlatform('twitter')}
          className="gap-2"
        >
          <span className="text-base font-bold">𝕏</span>
          تويتر
        </Button>
        <Button
          variant={platform === 'telegram' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setPlatform('telegram')}
          className="gap-2"
        >
          <span className="text-base">✈️</span>
          تيليجرام
        </Button>
      </div>

      <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
        {platform === 'twitter' && <AdminTwitter />}
        {platform === 'telegram' && <AdminTelegram />}
      </Suspense>
    </div>
  );
}
