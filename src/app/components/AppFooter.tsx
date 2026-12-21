export function AppFooter({ isDemoUser }: { isDemoUser: boolean }) {
    return (
        <footer className="shrink-0 border-t border-white/5 bg-[#060f1a]/90 px-3 py-1 text-center text-[10px] font-medium text-slate-500">
            {isDemoUser
                ? 'Explorer Demo · Castle progress saves to this browser.'
                : 'Cloud progress active · Secured via Supabase'}
        </footer>
    );
}
