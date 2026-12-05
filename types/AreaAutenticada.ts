import type { ReactNode, RefObject } from "react";
import type { CurrentUser, UserEditState, UserListItem, UserProfileDetails } from "./Usuario";
import type { ProcessParticipantRole } from "./ParticipacaoProcesso";
import type { CreateProfileState } from "./Rbac";
import type {
  PermissionDefinition,
  PermissionProfile,
  UserAccess,
} from "./Rbac";

export type SessionState =
  | { kind: "loading" }
  | { kind: "ready"; user: CurrentUser };

export type AuthenticatedPage =
  | "home"
  | "settings"
  | "users"
  | "institutional-catalog"
  | "collection-templates"
  | "processes"
  | "group"
  | "process-composition"
  | "process-tracking-list"
  | "process-samples"
  | "sample-receipt"
  | "submissions"
  | "sponsor-tracking"
  | "forms"
  | "ai-evaluations"
  | "triage"
  | "operational-observability"
  | "ai-observability";

export type AuthenticatedShellProps = {
  activePage: AuthenticatedPage;
  children: ReactNode;
  isProponentPageAllowed: boolean;
  isSponsorPageAllowed: boolean;
  isGroupManagerPageAllowed: boolean;
  showPageHeading: boolean;
};

export type AuthenticatedPagesLayoutProps = {
  children: ReactNode;
};

export type AuthenticatedModule = ProcessParticipantRole
  | "bracvam"
  | "administration"
  | "platform";

export type ModuleIndicatorProps = {
  module: AuthenticatedModule;
};

export type RoleIconProps = ModuleIndicatorProps & {
  className?: string;
};

export type SidebarProps = {
  activePage: AuthenticatedPage;
  activeModule: AuthenticatedModule;
  canViewProcesses: boolean;
  canViewSubmissions: boolean;
  canViewSponsorTracking: boolean;
  canViewGroup: boolean;
  canViewComposition: boolean;
  canViewObservability: boolean;
  canViewSettings: boolean;
  canManageForms: boolean;
  canViewAiEvaluations: boolean;
  canManageUsers: boolean;
  canManageInstitutionalCatalog: boolean;
  canManageLaboratoryAffiliations: boolean;
  expanded: boolean;
  user: CurrentUser;
};

export type AccessPanelState =
  | { kind: "closed" }
  | { kind: "loading"; user: UserListItem }
  | { kind: "error"; user: UserListItem; message: string }
  | {
      kind: "ready";
      user: UserListItem;
      profiles: PermissionProfile[];
      permissionCatalog: PermissionDefinition[];
      access: UserAccess;
      selectedProfileId: string;
      isSaving: boolean;
      isRemovingProfileId: string | null;
    };

export type AccessPanelProps = {
  panel: Exclude<AccessPanelState, { kind: "closed" }>;
  canManageAssignments: boolean;
  onClose: () => void;
  onRetry: () => void;
  onProfileChange: (profileId: string) => void;
  onGrant: () => void;
  onRemoveProfile: (profileId: string) => void;
};

export type UserEditDialogProps = {
  state: UserEditState;
  onChange: (fullName: string) => void;
  onClose: () => void;
  onSave: () => void;
};

export type CreateProfileDialogProps = {
  state: CreateProfileState;
  permissions: PermissionDefinition[];
  isCatalogLoading: boolean;
  onNameChange: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  onPermissionToggle: (permissionCode: string) => void;
  onClose: () => void;
  onSave: () => void;
};

export type ModalShellProps = {
  label: string;
  titleId: string;
  onClose: () => void;
  children: ReactNode;
};

export type AccessibleDialogHandle = RefObject<HTMLDivElement | null>;

export type DirectoryMessageProps = {
  message: string;
};

export type UserProfileDetailsProps = { userId: string };
export type UserProfileDetailsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; profile: UserProfileDetails };

export type WelcomeCardProps = {
  eyebrow: string;
  title: string;
  description: string;
};
