/**
 * Frontend DTO aliases for FastAPI OpenAPI schemas.
 *
 * Source of truth: backend Pydantic models.
 * Regenerate with: python backend/scripts/export_openapi.py
 */
import type { components } from './openapi'

type Schemas = components['schemas']

export type ParseStatus = Schemas['ParseStatus']
export type ValidationStatus = Schemas['ValidationStatus']
export type ExportFormat = Schemas['ExportFormat']
export type PartyInfo = Schemas['PartyInfo-Output']
export type LineItem = Schemas['LineItem-Output']
export type TaxBreakdown = Schemas['TaxBreakdown-Output']
export type InvoiceTotals = Schemas['InvoiceTotals-Output']
export type ValidationIssue = Schemas['ValidationIssue-Output']
export type ValidationMeta = Schemas['ValidationMeta-Output']
export type MismatchField = Schemas['MismatchField-Output']
export type InvoiceParseResponse = Schemas['InvoiceParseResponse-Output']
export type EmbeddedDocument = Schemas['EmbeddedDocument-Output']
export type DuplicateMatch = Schemas['DuplicateMatch']
export type HealthResponse = Schemas['HealthResponse']
export type HealthCheck = Schemas['HealthCheck']
export type LivenessResponse = Schemas['LivenessResponse']
export type ReadinessResponse = Schemas['ReadinessResponse']
export type ExportRequest = Schemas['ExportRequest']
export type ValidationReportRequest = Schemas['ValidationReportRequest']
export type ViewPdfRequest = Schemas['ViewPdfRequest']
export type AccountantPackageRequest = Schemas['AccountantPackageRequest']
export type CapabilitiesResponse = Schemas['CapabilitiesResponse']
export type SupportedFormat = Schemas['SupportedFormat']
export type FeedbackRequest = Schemas['FeedbackRequest']
export type FeedbackResponse = Schemas['FeedbackResponse']
export type FunnelEventRequest = Schemas['FunnelEventRequest']
export type FunnelEventResponse = Schemas['FunnelEventResponse']
export type MeResponse = Schemas['MeResponse']
export type AdminStatsResponse = Schemas['AdminStatsResponse']
export type HostStatusResponse = Schemas['HostStatusResponse']
export type HostDiskStatus = Schemas['HostDiskStatus']
export type HostMemoryStatus = Schemas['HostMemoryStatus']
export type HostLoadStatus = Schemas['HostLoadStatus']
export type VisitDayStat = Schemas['VisitDayStat']
export type ActionDayStat = Schemas['ActionDayStat']
export type PlanInfo = Schemas['PlanInfo']
export type RegisterResponse = Schemas['RegisterResponse']
export type MessageResponse = Schemas['MessageResponse']
export type OrgResponse = Schemas['OrgResponse']
export type BatchJobStatus = Schemas['BatchJobStatus']
export type BatchItemStatus = Schemas['BatchItemStatus']
export type BatchItemResponse = Schemas['BatchItemResponse']
export type BatchJobResponse = Schemas['BatchJobResponse']
export type HistoryItemResponse = Schemas['HistoryItemResponse']
export type HistoryListResponse = Schemas['HistoryListResponse']
export type HistoryItemStatus = HistoryItemResponse['status']

export type PlanUpgradeRequestResponse = Schemas['PlanRequestResponse']
export type PlanUpgradeRequestStatus = PlanUpgradeRequestResponse['status']
export type BillingCheckoutResponse = Schemas['BillingCheckoutResponse']
export type BillingCompleteResponse = Schemas['BillingCompleteResponse']
export type BillingConfigResponse = Schemas['BillingConfigResponse']
export type BillingPortalResponse = Schemas['BillingPortalResponse']

/** UI helper: FastAPI serializes decimals as strings; Number() also accepts number. */
export type DecimalValue = string | number
