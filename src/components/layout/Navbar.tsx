import React, { useEffect, useState } from 'react';
import {
    Settings as SettingsIcon,
    History,
    LogOut,
    ChevronDown,
    User,
    Smartphone,
    Network,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { InstallAppModal } from '../common/InstallAppModal';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavbarProps {
    navigation?: React.ReactNode;
    onOpenSettings: () => void;
    onOpenHistory: () => void;
    onOpenConcepts?: () => void;
    onGoHome?: () => void;
}

const iconAction = 'flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-1.5 sm:px-2 lg:px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer';

function usePwaInstall() {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [isStandalone, setIsStandalone] = useState(false);

    useEffect(() => {
        const standalone = window.matchMedia('(display-mode: standalone)').matches
            || Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
        setIsStandalone(standalone);
        const onPrompt = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
        };

        window.addEventListener('beforeinstallprompt', onPrompt);
        return () => window.removeEventListener('beforeinstallprompt', onPrompt);
    }, []);

    const promptInstall = async () => {
        if (!deferredPrompt) {
            return;
        }

        await deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result.outcome === 'accepted') {
            setDeferredPrompt(null);
        }
    };

    return {
        deferredPrompt,
        isStandalone,
        promptInstall
    };
}

interface ProfileMenuProps {
    fullName: string;
    email?: string;
    avatarUrl?: string;
    isDemoUser: boolean;
    showInstall: boolean;
    onInstall: () => void;
    onSignOut: () => Promise<void>;
}

function ProfileMenu({ fullName, email, avatarUrl, isDemoUser, showInstall, onInstall, onSignOut }: ProfileMenuProps) {
    const [open, setOpen] = useState(false);
    return (
        <div className="relative">
            <button
                type="button"
                aria-label="Account menu"
                aria-expanded={open}
                onClick={() => setOpen(current => !current)}
                className="flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1 sm:px-1.5 hover:border-white/20 hover:bg-white/10 transition-colors cursor-pointer"
            >
                {avatarUrl ? (
                    <img src={avatarUrl} alt={fullName} className="h-6 w-6 rounded-md object-cover border border-white/20" />
                ) : (
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-100 text-brand-700">
                        <User className="h-3.5 w-3.5" />
                    </div>
                )}
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-slate-400" />
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-700 bg-slate-900 py-2 text-slate-100 shadow-2xl z-40">
                        <div className="border-b border-white/10 px-4 py-2.5">
                            <div className="truncate text-sm font-bold text-white">{fullName}</div>
                            <div className="truncate text-xs text-slate-400">{email || 'Google User'}</div>
                            {isDemoUser && (
                                <span className="mt-1 inline-block rounded-md bg-amber-300/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                    Explorer Preview
                                </span>
                            )}
                        </div>
                        <div className="p-1.5 space-y-0.5">
                            {showInstall && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOpen(false);
                                        onInstall();
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                                >
                                    <Smartphone className="h-4 w-4 text-sky-300" />
                                    <span>Install App</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={async () => {
                                    setOpen(false);
                                    await onSignOut();
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                            >
                                <LogOut className="h-4 w-4" />
                                <span>Sign Out</span>
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export const Navbar: React.FC<NavbarProps> = ({
    navigation,
    onOpenSettings,
    onOpenHistory,
    onOpenConcepts,
    onGoHome,
}) => {
    const { user, signOut, isDemoUser } = useAuth();
    const [installModalOpen, setInstallModalOpen] = useState(false);
    const { deferredPrompt, isStandalone, promptInstall } = usePwaInstall();
    const avatarUrl = user?.user_metadata?.avatar_url;
    const fullName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Learner';
    const openInstall = () => (deferredPrompt ? void promptInstall() : setInstallModalOpen(true));

    return (
        <header className="app-navbar relative z-30 border-b border-white/10">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-1 sm:gap-2 px-2 py-1.5 sm:px-6">
                <button
                    type="button"
                    onClick={onGoHome}
                    className="flex shrink-0 items-center gap-2 text-left group cursor-pointer"
                    title="Return to home / choose topic"
                >
                    <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-amber-200/50 bg-gradient-to-br from-amber-200 via-amber-400 to-orange-500 text-[#281a08] shadow-sm transition-transform group-hover:scale-105">
                        <span className="text-xs sm:text-sm font-black tracking-wider">?Y</span>
                    </div>
                    <span className="hidden lg:inline font-display text-base font-black tracking-tight text-white group-hover:text-amber-200 transition-colors">
                        Curious-Y
                    </span>
                </button>

                {navigation}

                <div className="flex shrink-0 items-center gap-1">
                    {onOpenConcepts && (
                        <button type="button" onClick={onOpenConcepts} aria-label="Knowledge" title="Knowledge graph" className={iconAction}>
                            <Network aria-hidden="true" className="h-4 w-4 text-sky-300" />
                            <span className="hidden xl:inline">Knowledge</span>
                        </button>
                    )}
                    <button type="button" onClick={onOpenHistory} aria-label="History" title="View learning history and chats" className={iconAction}>
                        <History aria-hidden="true" className="h-4 w-4 text-indigo-300" />
                        <span className="hidden xl:inline">History</span>
                    </button>
                    <button type="button" onClick={onOpenSettings} aria-label="Settings" title="Settings" className={iconAction}>
                        <SettingsIcon aria-hidden="true" className="h-4 w-4 text-slate-300" />
                        <span className="hidden xl:inline">Settings</span>
                    </button>
                    {user && (
                        <ProfileMenu
                            fullName={fullName}
                            email={user.email}
                            avatarUrl={avatarUrl}
                            isDemoUser={isDemoUser}
                            showInstall={!isStandalone}
                            onInstall={openInstall}
                            onSignOut={signOut}
                        />
                    )}
                </div>
            </div>

            <InstallAppModal
                isOpen={installModalOpen}
                onClose={() => setInstallModalOpen(false)}
                onNativeInstall={promptInstall}
                canNativeInstall={!!deferredPrompt}
            />
        </header>
    );
};
