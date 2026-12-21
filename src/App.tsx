import React from 'react';
import { LoginModal } from './components/auth/LoginModal';
import { useAuth } from './context/AuthContext';
import { AppDialogs } from './app/components/AppDialogs';
import { AppFooter } from './app/components/AppFooter';
import { Navbar } from './components/layout/Navbar';
import { AppLoadingScreen } from './app/components/AppLoadingScreen';
import { AppShell } from './app/components/AppShell';
import { AppStatusAlerts } from './app/components/AppStatusAlerts';
import { AppViewNavigation } from './app/components/AppViewNavigation';
import { ProductionPanel } from './app/components/ProductionPanel';
import { useAppController } from './app/hooks/useAppController';
import { AppWorkspace } from './app/views/AppWorkspace';
import { KNOWLEDGE_RESOURCES } from './game/economy';
import { nextGoalTopic } from './lib/kingdom/goals';
import { ResourceBar } from './components/game/ResourceBar';

function relevantResources(app: ReturnType<typeof useAppController>) {
    const goal = app.goalPreference.goal;
    const topic = goal ? nextGoalTopic(app.kingdom.state, goal) : undefined;
    const relatedTopics = [topic, app.learning.currentQuestion?.topic, app.learning.pendingTopic];
    return KNOWLEDGE_RESOURCES.filter(resource => relatedTopics.includes(resource.topic)
        || app.learning.reward?.lines.some(line => line.key === resource.key)).map(resource => resource.key);
}

function learningIndicator(app: ReturnType<typeof useAppController>) {
    if (app.learning.isLoadingQuestion) {
        return 'preparing' as const;
    }

    return app.learning.currentQuestion && !app.learning.isAnswered ? 'ready' as const : undefined;
}

export const AppContent: React.FC = () => {
    const app = useAppController();

    if (app.auth.loading) {
        return <AppLoadingScreen />;
    }

    if (!app.auth.user) {
        return <LoginModal />;
    }

    const resources = (
        <ResourceBar
            state={app.kingdom.state}
            unavailable={app.kingdom.unavailable}
            topics={relevantResources(app)}
            actions={<ProductionPanel state={app.kingdom.state} unavailable={app.kingdom.unavailable} act={app.kingdom.act} />}
        />
    );

    return (
        <AppShell>
            <div className="shrink-0 z-30 bg-[#071320]/95 backdrop-blur-xl border-b border-white/10 pt-[env(safe-area-inset-top,0px)]">
                <Navbar
                    resources={resources}
                    onOpenSettings={app.dialogs.openSettings}
                    onOpenHistory={app.dialogs.openHistory}
                    onOpenConcepts={app.openConcepts}
                    onGoHome={app.learning.resetHome}
                />
            </div>
            <main id="game-stage" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-2.5 sm:px-4 sm:py-3 space-y-3 scroll-pb-4">
                <AppStatusAlerts
                    kingdomError={app.kingdom.error}
                    kingdomUnavailable={app.kingdom.unavailable}
                    resetError={app.learning.resetError}
                    settingsError={app.settings.error}
                    isDemoUser={app.auth.isDemoUser}
                    onRetryKingdom={() => void app.kingdom.retryPending()}
                    onReloadKingdom={() => void app.kingdom.refresh()}
                />
                <AppWorkspace app={app} />
            </main>
            <div className="shrink-0 z-30 border-t border-white/10 bg-[#07111e]/98 backdrop-blur-xl">
                <AppViewNavigation
                    view={app.navigation.view}
                    state={app.kingdom.state}
                    unavailable={app.kingdom.unavailable}
                    castleActionAvailable={app.castleActionAvailable}
                    learning={learningIndicator(app)}
                    onViewChange={app.navigation.selectTab}
                />
                <AppFooter isDemoUser={app.auth.isDemoUser} />
            </div>
            <AppDialogs
                settingsOpen={app.dialogs.settingsOpen}
                historyOpen={app.dialogs.historyOpen}
                onCloseSettings={app.dialogs.closeSettings}
                onCloseHistory={app.dialogs.closeHistory}
                onSelectHistory={app.learning.selectFromHistory}
                onResetProgress={app.learning.resetProgress}
            />
        </AppShell>
    );
};

export const App: React.FC = () => {
    const { user } = useAuth();
    return <AppContent key={user?.id ?? 'signed-out'} />;
};

export default App;
