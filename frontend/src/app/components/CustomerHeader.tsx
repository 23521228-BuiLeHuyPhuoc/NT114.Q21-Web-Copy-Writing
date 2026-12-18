import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from '@/lib/next-router-compat';
import { useAuth } from '@/app/contexts/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/app/components/ui/avatar';
import { Badge } from '@/app/components/ui/badge';
import {
  Bell,
  Wand2,
  ChevronDown,
  User,
  CreditCard,
  Settings,
  LogOut,
  Crown,
  HelpCircle,
} from 'lucide-react';
import { BREADCRUMB_MAP, QUICK_ACTIONS } from '@/lib/customerHeaderConfig';
import { getCustomerRoleDef } from '@/lib/permissions';
import {
  useHeaderNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '@/hooks/queries/useNotifications';
import type { UiNotification } from '@/services/notificationService';

export function CustomerHeader() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const { data: headerNotifications } = useHeaderNotifications();
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();
  const notifications = headerNotifications || [];

  const [notiOpen, setNotiOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const notiRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const unread = notifications.filter((notification) => !notification.read).length;
  const pageTitle = BREADCRUMB_MAP[location.pathname] || 'CopyPro';
  const userInitial = user?.name?.charAt(0).toUpperCase() || 'U';
  const firstName = user?.name?.split(' ')[0] || 'User';
  const customerRoleDef = getCustomerRoleDef(user?.customerRole);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (notiRef.current && !notiRef.current.contains(event.target as Node)) setNotiOpen(false);
      if (userRef.current && !userRef.current.contains(event.target as Node)) setUserOpen(false);
    };

    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    setNotiOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  const markAllRead = () => {
    if (markAllReadMutation.isPending) return;
    markAllReadMutation.mutate();
  };

  const openNotification = (notification: UiNotification) => {
    if (!notification.read) {
      markReadMutation.mutate(notification.id);
    }

    setNotiOpen(false);
    if (notification.actionUrl) {
      navigate(notification.actionUrl);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-[68px] flex-shrink-0 items-center gap-3 border-b border-border bg-card/95 px-5 backdrop-blur-xl lg:px-8">
      <div className="hidden min-w-0 flex-1 flex-wrap items-center gap-2 md:flex">
        <Link to="/dashboard" className="shrink-0 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground">
          Workspace
        </Link>
        <span className="text-border text-xs">/</span>
        <span className="min-w-0 whitespace-normal break-words text-sm font-semibold leading-tight text-foreground">
          {pageTitle}
        </span>
      </div>

      <div className="min-w-0 flex-1 break-words text-sm font-semibold leading-tight text-foreground md:hidden">
        {pageTitle}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={() => navigate('/generate')}
          className="hidden h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-paper transition-colors hover:bg-primary/90 sm:flex"
        >
          <Wand2 className="w-3.5 h-3.5" />
          Tạo copy
        </button>

        <div className="relative" ref={notiRef}>
          <button
            onClick={() => { setNotiOpen(!notiOpen); setUserOpen(false); }}
            className="relative w-9 h-9 flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unread > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-destructive rounded-full ring-2 ring-card" />
            )}
          </button>

          {notiOpen && (
            <div className="absolute top-full right-0 mt-2 w-80 bg-card rounded-lg shadow-2xl border border-border z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-sm text-foreground">Thông báo</p>
                  {unread > 0 && (
                    <span className="bg-destructive text-destructive-foreground text-[11px] font-bold rounded-full px-1.5 py-0.5">
                      {unread} mới
                    </span>
                  )}
                </div>
                {unread > 0 && (
                  <button
                    onClick={markAllRead}
                    disabled={markAllReadMutation.isPending}
                    className="text-xs text-primary hover:text-primary/80 font-semibold transition-colors disabled:opacity-60"
                  >
                    Đọc tất cả
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
                {notifications.length === 0 && (
                  <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                    Chưa có thông báo nào
                  </div>
                )}

                {notifications.map((notification) => {
                  const Icon = notification.icon;

                  return (
                    <button
                      key={notification.id}
                      onClick={() => openNotification(notification)}
                      className={`w-full flex items-start gap-3 px-4 py-3 hover:bg-surface-muted transition-colors text-left ${
                        !notification.read ? 'bg-primary/5' : ''
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${notification.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm truncate ${!notification.read ? 'font-semibold text-foreground' : 'font-medium text-foreground/80'}`}>
                          {notification.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{notification.desc}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{notification.time}</p>
                      </div>
                      {!notification.read && <span className="w-2 h-2 bg-destructive rounded-full flex-shrink-0 mt-1.5" />}
                    </button>
                  );
                })}
              </div>

              <div className="border-t px-4 py-2.5">
                <Link
                  to="/notifications"
                  onClick={() => setNotiOpen(false)}
                  className="text-xs text-primary hover:text-primary/80 font-semibold transition-colors"
                >
                  Xem tất cả thông báo →
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={userRef}>
          <button
            onClick={() => { setUserOpen(!userOpen); setNotiOpen(false); }}
            className="flex items-center gap-2 h-9 pl-1 pr-2 rounded-lg hover:bg-muted transition-colors"
          >
            <Avatar className="w-7 h-7">
              <AvatarImage src={user?.avatar || undefined} alt={user?.name || 'Avatar'} className="object-cover" />
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                {userInitial}
              </AvatarFallback>
            </Avatar>
            <span className="hidden sm:block text-sm font-semibold text-foreground max-w-24 truncate">{firstName}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${userOpen ? 'rotate-180' : ''}`} />
          </button>

          {userOpen && (
            <div className="absolute top-full right-0 mt-2 w-60 bg-card rounded-lg shadow-2xl border border-border z-50 overflow-hidden">
              <div className="border-b bg-surface-muted px-4 py-4">
                <div className="flex items-center gap-3">
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={user?.avatar || undefined} alt={user?.name || 'Avatar'} className="object-cover" />
                    <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                      {userInitial}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-foreground truncate">{user?.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    <Badge className={`mt-1 h-5 gap-1 border px-1.5 py-0 text-[11px] ${customerRoleDef?.color || 'bg-muted'} ${customerRoleDef?.textColor || 'text-foreground/75'} ${customerRoleDef?.borderColor || 'border-border'}`}>
                      <Crown className="h-2.5 w-2.5" /> {customerRoleDef?.label || 'Khách hàng'}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="p-2">
                <p className="mb-1.5 px-2 text-xs font-bold uppercase tracking-[.06em] text-muted-foreground">
                  Truy cập nhanh
                </p>
                <div className="mb-2 grid grid-cols-2 gap-1">
                  {QUICK_ACTIONS.map((action) => {
                    const Icon = action.icon;
                    return (
                      <Link
                        key={action.path}
                        to={action.path}
                        onClick={() => setUserOpen(false)}
                        className="group flex min-w-0 items-center gap-2 rounded-md p-2 transition-colors hover:bg-surface-muted"
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10">
                          <Icon className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <span className="min-w-0 text-left text-xs leading-4 text-muted-foreground">{action.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="border-t p-2 space-y-0.5">
                {[
                  { icon: User, label: 'Hồ sơ', path: '/profile' },
                  { icon: CreditCard, label: 'Thanh toán', path: '/billing' },
                  { icon: Crown, label: 'Nâng gói', path: '/billing' },
                  { icon: Settings, label: 'Cài đặt', path: '/profile' },
                  { icon: HelpCircle, label: 'Hỗ trợ', path: '/contact' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.path + item.label}
                      to={item.path}
                      onClick={() => setUserOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-muted transition-colors group"
                    >
                      <Icon className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                      <span className="text-sm text-foreground/80 group-hover:text-foreground font-medium transition-colors">{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="border-t p-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-destructive/10 transition-colors group"
                >
                  <LogOut className="w-3.5 h-3.5 text-muted-foreground group-hover:text-destructive transition-colors" />
                  <span className="text-sm font-medium text-foreground/80 group-hover:text-destructive transition-colors">Đăng xuất</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
