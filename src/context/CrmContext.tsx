import React, { createContext, useContext, useMemo } from 'react';
import { AuthProvider, useAuth, type AuthContextValue } from './AuthContext';
import { SetupProvider, useSetup, type SetupContextValue } from './SetupContext';
import {
  LeadsContactsProvider,
  useLeadsContacts,
  type LeadsContactsContextValue,
  type CreateLeadInput,
  type ConvertLeadInput,
  type CreateContactInput,
  type CreateAccountInput,
} from './LeadsContactsContext';
import {
  DealsFinancialProvider,
  useDealsFinancial,
  type DealsFinancialContextValue,
  type QuickDealPayload,
  type CreateContactDealInput,
  type CreateDealInput,
  type StageHistoryEntry,
  type OrderAttributionEntry,
} from './DealsFinancialContext';
import {
  CommsActivitiesProvider,
  useCommsActivities,
  type CommsActivitiesContextValue,
} from './CommsActivitiesContext';
import {
  CadencesProvider,
  useCadences,
  type CadencesContextValue,
  type CreateCadenceInput,
  type EnrollCadenceResult,
} from './CadencesContext';
import {
  AiAgentProvider,
  useAiAgent,
  type AiAgentContextValue,
  type RequestAiReplyInput,
  type RequestAiSummaryInput,
} from './AiAgentContext';
import {
  EmailSyncProvider,
  useEmailSync,
  type EmailSyncContextValue,
  type SaveEmailConnectionInput,
  type SaveEmailTemplateInput,
  type SendTrackedEmailInput,
} from './EmailSyncContext';
import {
  ServiceDeskProvider,
  useServiceDesk,
  type ServiceDeskContextValue,
  type SaveWebformInput,
  type CreateSupportCaseInput,
  type AddCaseCommentInput,
  type SaveSlaPolicyInput,
} from './ServiceDeskContext';
import {
  TelephonyProvider,
  useTelephony,
  type TelephonyContextValue,
  type StartCallInput,
  type SaveTelephonyConfigInput,
  type TestTelephonyResult,
} from './TelephonyContext';

export {
  useAuth,
  useSetup,
  useLeadsContacts,
  useDealsFinancial,
  useCommsActivities,
  useCadences,
  useAiAgent,
  useEmailSync,
  useServiceDesk,
  useTelephony,
  type AuthContextValue,
  type SetupContextValue,
  type LeadsContactsContextValue,
  type DealsFinancialContextValue,
  type CommsActivitiesContextValue,
  type CadencesContextValue,
  type AiAgentContextValue,
  type EmailSyncContextValue,
  type ServiceDeskContextValue,
  type TelephonyContextValue,
  type StartCallInput,
  type SaveTelephonyConfigInput,
  type TestTelephonyResult,
  type SaveWebformInput,
  type CreateSupportCaseInput,
  type AddCaseCommentInput,
  type SaveSlaPolicyInput,
  type SaveEmailConnectionInput,
  type SaveEmailTemplateInput,
  type SendTrackedEmailInput,
  type RequestAiReplyInput,
  type RequestAiSummaryInput,
  type CreateCadenceInput,
  type EnrollCadenceResult,
  type CreateLeadInput,
  type ConvertLeadInput,
  type CreateContactInput,
  type CreateAccountInput,
  type QuickDealPayload,
  type CreateContactDealInput,
  type CreateDealInput,
  type StageHistoryEntry,
  type OrderAttributionEntry,
};

export type CrmContextValue = Omit<
  AuthContextValue,
  'setCurrentUser' | 'setSyncStatus' | 'setCurrentOrgId' | 'belongsToCurrentOrg' | 'data' | 'setData' | 'setSignals'
> &
  SetupContextValue &
  LeadsContactsContextValue &
  DealsFinancialContextValue &
  CommsActivitiesContextValue &
  CadencesContextValue &
  AiAgentContextValue &
  EmailSyncContextValue &
  ServiceDeskContextValue &
  TelephonyContextValue;

const CrmContext = createContext<CrmContextValue | null>(null);

function CrmFacadeBridge({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const setup = useSetup();
  const leadsContacts = useLeadsContacts();
  const dealsFinancial = useDealsFinancial();
  const commsActivities = useCommsActivities();
  const cadences = useCadences();
  const aiAgent = useAiAgent();
  const emailSync = useEmailSync();
  const serviceDesk = useServiceDesk();
  const telephony = useTelephony();

  const value = useMemo<CrmContextValue>(
    () => ({
      authReady: auth.authReady,
      firebaseUser: auth.firebaseUser,
      currentUser: auth.currentUser,
      users: auth.users,
      setUsers: auth.setUsers,
      syncStatus: auth.syncStatus,
      authError: auth.authError,
      isPreviewMode: auth.isPreviewMode,
      enterPreviewMode: auth.enterPreviewMode,
      exitPreviewMode: auth.exitPreviewMode,
      signInWithGoogle: auth.signInWithGoogle,
      signOutUser: auth.signOutUser,
      userSecurityContext: auth.userSecurityContext,
      ...setup,
      ...leadsContacts,
      ...dealsFinancial,
      ...commsActivities,
      ...cadences,
      ...aiAgent,
      ...emailSync,
      ...serviceDesk,
      ...telephony,
    }),
    [auth, setup, leadsContacts, dealsFinancial, commsActivities, cadences, aiAgent, emailSync, serviceDesk, telephony]
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

/**
 * Composes all 10 domain providers (Auth -> Setup -> LeadsContacts -> DealsFinancial -> CommsActivities -> Cadences -> AiAgent -> EmailSync -> ServiceDesk -> Telephony)
 * and provides a 100% backward-compatible `useCrm()` facade alongside granular domain hooks.
 */
export function CrmProvider({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <SetupProvider>
        <LeadsContactsProvider>
          <DealsFinancialProvider>
            <CommsActivitiesProvider>
              <CadencesProvider>
                <AiAgentProvider>
                  <EmailSyncProvider>
                    <ServiceDeskProvider>
                      <TelephonyProvider>
                        <CrmFacadeBridge>{children}</CrmFacadeBridge>
                      </TelephonyProvider>
                    </ServiceDeskProvider>
                  </EmailSyncProvider>
                </AiAgentProvider>
              </CadencesProvider>
            </CommsActivitiesProvider>
          </DealsFinancialProvider>
        </LeadsContactsProvider>
      </SetupProvider>
    </AuthProvider>
  );
}

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) {
    throw new Error('useCrm must be used inside CrmProvider');
  }
  return ctx;
}
