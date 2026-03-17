import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { BarChart3, Settings } from 'lucide-react';
import ChatAnalytics from '@/components/ChatAnalytics';
import ChatbotSettings from '@/components/ChatbotSettings';
import { getToken } from './shared';

export default function AdminChatbot() {
  const [subTab, setSubTab] = useState<'analytics' | 'settings'>('analytics');

  return (
    <div className="space-y-6">
      <div className="flex gap-2 border-b border-border/30 pb-2">
        <Button variant={subTab === 'analytics' ? 'default' : 'ghost'} size="sm" onClick={() => setSubTab('analytics')} className="gap-1">
          <BarChart3 className="h-3.5 w-3.5" /> التحليلات
        </Button>
        <Button variant={subTab === 'settings' ? 'default' : 'ghost'} size="sm" onClick={() => setSubTab('settings')} className="gap-1">
          <Settings className="h-3.5 w-3.5" /> الإعدادات
        </Button>
      </div>
      {subTab === 'analytics' && <ChatAnalytics />}
      {subTab === 'settings' && <ChatbotSettings getToken={getToken} />}
    </div>
  );
}
