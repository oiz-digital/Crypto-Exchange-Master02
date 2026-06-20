import { ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  TrendingUp,
  Wallet,
  Bell,
  User,
  Megaphone,
  LogOut,
  Menu,
  X,
  Activity,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useGetNotifications } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/market", icon: TrendingUp, label: "Market" },
  { href: "/wallet", icon: Wallet, label: "Wallet" },
  { href: "/notifications", icon: Bell, label: "Notifications" },
  { href: "/announcements", icon: Megaphone, label: "Announcements" },
  { href: "/profile", icon: User, label: "Profile" },
];

function NavItem({
  href,
  icon: Icon,
  label,
  badge,
  onClick,
}: {
  href: string;
  icon: typeof LayoutDashboard;
  label: string;
  badge?: number;
  onClick?: () => void;
}) {
  const [location] = useLocation();
  const active = location === href || location.startsWith(href + "/");
  return (
    <Link href={href} onClick={onClick}>
      <div
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded text-sm font-medium transition-colors cursor-pointer",
          active
            ? "bg-primary/10 text-primary border border-primary/20"
            : "text-muted-foreground hover:text-foreground hover:bg-accent"
        )}
        data-testid={`nav-${label.toLowerCase()}`}
      >
        <Icon size={16} className={active ? "text-primary" : ""} />
        <span className="flex-1">{label}</span>
        {badge != null && badge > 0 && (
          <Badge
            variant="secondary"
            className="h-4 min-w-4 px-1 text-[10px] bg-primary text-primary-foreground"
          >
            {badge > 99 ? "99+" : badge}
          </Badge>
        )}
      </div>
    </Link>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: notifications } = useGetNotifications({ limit: 50 });
  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;

  const closeMobile = () => setMobileOpen(false);

  const Sidebar = ({ mobile = false }: { mobile?: boolean }) => (
    <div
      className={cn(
        "flex flex-col h-full bg-card border-r border-border",
        mobile ? "w-64" : "w-56"
      )}
    >
      <div className="flex items-center gap-2 px-4 py-4 border-b border-border">
        <Activity size={20} className="text-primary" />
        <span className="text-base font-bold tracking-tight text-foreground">
          ZEBVIX
        </span>
      </div>

      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavItem
            key={item.href}
            {...item}
            badge={item.href === "/notifications" ? unreadCount : undefined}
            onClick={mobile ? closeMobile : undefined}
          />
        ))}
      </nav>

      <div className="p-2 border-t border-border">
        <Separator className="mb-2" />
        <div className="px-3 py-1.5 text-xs text-muted-foreground truncate">
          {user?.firstName} {user?.lastName}
        </div>
        <div className="px-3 py-0.5 text-xs text-muted-foreground/60 truncate mb-2">
          {user?.email}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
          onClick={() => {
            closeMobile();
            logout();
          }}
          data-testid="button-logout"
        >
          <LogOut size={14} />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <div className="hidden md:flex flex-col fixed left-0 top-0 bottom-0 z-20">
        <Sidebar />
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          onClick={closeMobile}
        >
          <div className="absolute inset-0 bg-black/60" />
          <div className="absolute left-0 top-0 bottom-0 z-50" onClick={(e) => e.stopPropagation()}>
            <Sidebar mobile />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col md:ml-56 min-w-0">
        <header className="md:hidden flex items-center gap-3 px-4 h-12 border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-30">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setMobileOpen(true)}
            data-testid="button-menu"
          >
            {mobileOpen ? <X size={16} /> : <Menu size={16} />}
          </Button>
          <Activity size={16} className="text-primary" />
          <span className="text-sm font-bold tracking-tight">ZEBVIX</span>
        </header>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex flex-col w-96 bg-card border-r border-border p-8">
        <div className="flex items-center gap-2 mb-12">
          <Activity size={22} className="text-primary" />
          <span className="text-xl font-bold tracking-tight">ZEBVIX</span>
        </div>
        <div className="flex-1 flex flex-col justify-center">
          <h2 className="text-2xl font-bold text-foreground mb-3">
            Professional crypto trading
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed mb-8">
            Access 196 trading pairs with live market data, portfolio tracking, and institutional-grade security.
          </p>
          <div className="space-y-3">
            {[
              "Live prices from 100+ markets",
              "Secure JWT authentication",
              "Portfolio wallet management",
              "Real-time notifications",
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-1 h-1 rounded-full bg-primary flex-shrink-0" />
                {feature}
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground/50">
          &copy; {new Date().getFullYear()} Zebvix Exchange
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <Activity size={20} className="text-primary" />
            <span className="text-lg font-bold tracking-tight">ZEBVIX</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
