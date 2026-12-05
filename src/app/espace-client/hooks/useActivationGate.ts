import { api } from "../api";
import { useAuth } from "../AuthContext";
import { useApiData } from "../hooks";

export interface ActivationState {
  loading: boolean;
  cardActive: boolean;
  hasActiveContract: boolean;
  isActivated: boolean;
}

export function useActivationGate(): ActivationState {
  const { profile } = useAuth();
  const contractsQ = useApiData((t) => api.contracts(t));

  const contracts = (contractsQ.data?.contracts ?? []) as any[];
  const cardActive = !!(profile as any)?.cardActive;
  const hasActiveContract = contracts.some((c: any) => c.status === "active");
  const isActivated = cardActive && hasActiveContract;

  return {
    loading: contractsQ.loading,
    cardActive,
    hasActiveContract,
    isActivated,
  };
}
