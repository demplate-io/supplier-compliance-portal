import { Outlet } from "react-router-dom";

import { useLogout } from "@/auth/api";
import { useSession } from "@/auth/AuthProvider";
import { AppShell, Avatar, Button, Icon, SegmentedNav } from "@/design-system";
import { Phase, type QueuePhase } from "@/entities/case/model";
import { useCasePlans } from "@/entities/case/plans";
import { queueOf } from "@/entities/case/rules";
import { CaseProvider } from "@/entities/case/store";
import { useFlagDialog } from "@/entities/supplier/flag-dialog";
import { FlagDialogProvider } from "@/features/flag-supplier/FlagDialog";
import { paths } from "@/shared/routes";

const caseViews = [paths.progress, paths.resolved];

export function AppLayout() {
  const { user } = useSession();
  return (
    <CaseProvider>
      <FlagDialogProvider>
        <AppShell
          brand={<img src="/logo-mark.png" alt="" className="size-10 rounded-lg" />}
          brandTo={paths.open}
          brandLabel="FairToy: the queue"
          railLabel="App menu"
          nav={[
            { label: "Home", icon: <Icon name="home" size={21} /> },
            { to: paths.open, label: "Case", icon: <Icon name="queue" size={21} />, matches: caseViews },
            {
              to: paths.catalogue,
              label: "Toys",
              icon: <Icon name="catalogue" size={21} />,
              matches: [paths.catalogue],
            },
            { label: "Reports", icon: <Icon name="chart" size={21} /> },
          ]}
          footerNav={[{ label: "Settings", icon: <Icon name="settings" size={21} /> }]}
          avatar={<Avatar name={user.username} label={`Signed in as ${user.username}`} />}
          header={<Header />}
        >
          <div className="flex flex-col gap-4 p-5">
            <Outlet />
          </div>
        </AppShell>
      </FlagDialogProvider>
    </CaseProvider>
  );
}

function Header() {
  const { finisher } = useSession();
  const { ready, plans } = useCasePlans();
  const openFlag = useFlagDialog();
  const logout = useLogout();
  const count = (phase: QueuePhase) => (ready ? queueOf(plans, phase).length : undefined);

  return (
    <>
      <FinisherBlock name={finisher.name} sub={`${finisher.finisher_id} · Supplier compliance`} />
      <SegmentedNav
        label="Views"
        items={[
          { to: paths.open, label: "Queue", count: count(Phase.Open), countLabel: "to decide" },
          {
            to: paths.progress,
            label: "In progress",
            count: count(Phase.Progress),
            countLabel: "in progress",
            matches: [paths.resolved],
          },
          { to: paths.catalogue, label: "Toys catalogue", matches: [paths.catalogue] },
        ]}
      />
      <div className="flex-1" />
      <Button variant="primary" onClick={() => openFlag()}>
        <Icon name="flag" />
        Flag a supplier
      </Button>
      <Button variant="ghost" size="sm" onClick={() => logout.mutate()}>
        Log out
      </Button>
    </>
  );
}

/** The finisher in view. There is one per login, so nothing to switch to. */
function FinisherBlock({ name, sub }: { name: string; sub: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  return (
    <div className="flex items-center gap-2.5 rounded-lg py-1.5 pr-3 pl-1">
      <span
        aria-hidden="true"
        className="flex size-[34px] items-center justify-center rounded-md bg-muted text-[13px] font-bold text-foreground-secondary"
      >
        {initials}
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[15px] font-bold">{name}</span>
        <span className="text-caption text-muted-foreground">{sub}</span>
      </span>
      <span aria-hidden="true" className="text-muted-foreground opacity-40">
        <Icon name="chevron-down" />
      </span>
      <span className="sr-only">You see only your own toys, suppliers and decisions.</span>
    </div>
  );
}
