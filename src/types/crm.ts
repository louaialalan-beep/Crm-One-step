export type CrmModuleKey =
  | 'leads'
  | 'contacts'
  | 'accounts'
  | 'deals'
  | 'quotes'
  | 'sales_orders'
  | 'invoices'
  | 'tasks';

export type FieldAccessLevel = 'read_write' | 'read_only' | 'hidden';

export interface CrmAddonFlags {
  whatsapp_campaigns: boolean;
  meta_direct: boolean;
  custom_functions: boolean;
}

export type OrganizationPlan = 'Free' | 'Growth' | 'Starter' | 'Pro' | 'Enterprise';

export type PaymentStatus = 'paid' | 'trialing' | 'past_due' | 'suspended';
export type BillingProvider = 'moyasar' | 'tap' | 'stripe';

export interface CrmOrganization {
  id: string;
  org_id: string;
  ownerId: string;
  name: string;
  plan: OrganizationPlan;
  seats_limit: number;
  active_users_count: number;
  customers_count?: number;
  payment_status?: PaymentStatus;
  billing_provider?: BillingProvider;
  subscription_id?: string;
  is_active?: boolean;
  vat_number?: string;
  addons: CrmAddonFlags;
  numbers_limit?: number;
  messages_used?: number;
  messages_limit?: number;
  created_by: string;
  created_at?: string;
}

export interface ModuleCrudPermission {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
}

export interface CrmUser {
  id: string;
  uid: string;
  org_id?: string;
  fullName: string;
  email: string;
  jobTitle?: string;
  profileId: string;
  roleId: string;
  department?: string;
  avatarUrl?: string;
  status: 'active' | 'inactive';
  is_super_admin?: boolean;
}

export interface CrmProfile {
  id: string;
  ownerId: string;
  org_id?: string;
  name: string;
  description?: string;
  isSystem: boolean;
  modulePermissions: Record<CrmModuleKey, ModuleCrudPermission>;
  fieldSecurity: Record<string, Record<string, FieldAccessLevel>>;
  addonPermissions?: CrmAddonFlags;
}

export interface CrmRole {
  id: string;
  ownerId: string;
  org_id?: string;
  name: string;
  reportsToRoleId?: string;
  dataVisibility: 'private' | 'team' | 'organization';
  hide_subordinates_data?: boolean;
  description?: string;
}

export interface CustomField {
  id: string;
  ownerId: string;
  org_id?: string;
  module: CrmModuleKey;
  fieldKey: string;
  api_name?: string;
  label: string;
  fieldType: 'text' | 'number' | 'currency' | 'select' | 'date' | 'boolean' | 'email' | 'phone';
  section: string;
  required: boolean;
  order: number;
  options?: string[];
}

export type LeadStatus = 'جديد' | 'تم التواصل' | 'مؤهل للتحويل' | 'غير مهتم';

export type LeadChannel =
  | 'whatsapp'
  | 'instagram'
  | 'messenger'
  | 'website'
  | 'phone'
  | 'referral';

export interface Lead {
  id: string;
  ownerId: string;
  org_id?: string;
  unique_id: string; // RWQ-xxxxx
  leadUniqueId?: string;
  fullName: string;
  company?: string;
  jobTitle?: string;
  email?: string;
  phone?: string;
  altContact?: string;
  source?: string;
  channel?: LeadChannel;
  campaign?: string;
  adId?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  status: LeadStatus;
  aiScore: number;
  estimatedValue: number;
  approvedBudget?: number;
  assignedToName: string;
  city?: string;
  tags?: string[];
  lastActivityLabel?: string;
  lastMessageSnippet?: string;
  awaitingReplyHours?: number;
  followUpAt?: string;
  notes?: string;
  converted?: boolean;
  convertedAt?: string;
  convertedContactId?: string;
  convertedAccountId?: string;
  convertedDealId?: string;
  customValues?: Record<string, string | number | boolean>;
  opt_out?: boolean;
  last_campaign_sent_at?: string;
  leadScore?: number;
  ownerName?: string;
  createdAt?: string;
}

export type ContactStatus =
  | 'عميل نشط'
  | 'بانتظار عرض سعر'
  | 'عميل متكرر (VIP)'
  | 'متوقف / غير نشط';

export interface Contact {
  id: string;
  ownerId: string;
  org_id?: string;
  fullName: string;
  accountId: string;
  accountName: string;
  jobTitle?: string;
  email?: string;
  phone?: string;
  city?: string;
  isPrimary: boolean;
  leadUniqueId?: string;
  primarySource?: string;
  contactStatus?: ContactStatus | string;
  channel?: LeadChannel;
  assignedToName?: string;
  tags?: string[];
  lastActivityLabel?: string;
  lastMessageSnippet?: string;
  notes?: string;
  customValues?: Record<string, string | number | boolean>;
  opt_out?: boolean;
  last_campaign_sent_at?: string;
  repeatOrderCount?: number;
  lifetimeRevenue?: number;
  lastTouchSource?: string;
  ownerName?: string;
}

export interface Account {
  id: string;
  ownerId: string;
  org_id?: string;
  name: string;
  industry: string;
  city?: string;
  tier: 'استراتيجي' | 'مؤسسات' | 'نمو';
  annualRevenue: number;
  employeesCount?: number;
  website?: string;
  accountManager: string;
  leadUniqueId?: string;
  ownerName?: string;
}

export type DealStage =
  | 'تأهيل مبدئي'
  | 'تحديد الاحتياج'
  | 'عرض سعر'
  | 'تفاوض'
  | 'مكتملة'
  | 'خسارة';

export type CurrencyRateMode = 'fixed' | 'live';

export interface OrganizationCurrency {
  code: string;
  name: string;
  englishName?: string;
  symbol: string;
  symbolPosition?: 'prefix' | 'suffix';
  decimals?: number;
  rateMode: CurrencyRateMode;
  rateToBase: number;
  liveSpreadPercent?: number;
  isPrimary: boolean;
  isActive: boolean;
  isCustom?: boolean;
  updatedAt: string;
}

export interface Deal {
  id: string;
  ownerId: string;
  org_id?: string;
  title: string;
  accountId: string;
  accountName: string;
  amount: number;
  currency: string;
  exchangeRate?: number;
  stage: DealStage;
  probability: number;
  closeDate: string;
  ownerName: string;
  nextStep?: string;
  leadUniqueId?: string;
  contactId?: string;
}

export type TaxMode = 'exclusive' | 'inclusive';

export type LineItemUnit = 'حبة' | 'ساعة' | 'اشتراك' | 'مشروع';

export type DiscountType = 'percentage' | 'fixed' | 'amount';

export interface FinancialLineItem {
  id: string;
  productName?: string;
  name?: string;
  description?: string;
  unit?: LineItemUnit;
  quantity: number;
  unitPrice: number;
  discountType: DiscountType;
  discountValue: number;
  taxRate?: 15 | 0 | number;
  vatRate?: number;
  // Quantity tracking for Sales Orders
  deliveredQuantity?: number;
  invoicedQuantity?: number;
}

export interface InvoicePaymentRecord {
  id: string;
  date: string;
  amount: number;
  method: 'تحويل بنكي' | 'مدى' | 'بطاقة ائتمانية' | 'نقدي';
  referenceNumber: string;
  notes?: string;
}

export interface Quote {
  id: string;
  ownerId: string;
  org_id?: string;
  quoteNumber: string;
  subject: string;
  dealId: string;
  dealTitle?: string;
  accountId?: string;
  accountName: string;
  contactId?: string;
  contactName?: string;
  leadUniqueId?: string;
  ownerName?: string;
  issueDate?: string;
  validUntil: string;
  currency?: string;
  exchangeRate?: number;
  paymentTerms?: string;
  deliveryDuration?: string;
  termsAndConditions?: string;
  customerNotes?: string;
  notes?: string;
  taxMode?: TaxMode;
  lineItems?: FinancialLineItem[];
  subtotalAmount?: number;
  discountTotal?: number;
  taxableAmount?: number;
  vatAmount?: number;
  totalAmount: number;
  status: 'مسودة' | 'مرسل' | 'مؤهل' | 'مقبول' | 'مكتملة' | 'مرفوض' | 'منتهي' | 'خسارة';
}

export interface SalesOrder {
  id: string;
  ownerId: string;
  org_id?: string;
  orderNumber: string;
  quoteId?: string;
  quoteNumber?: string;
  customerPoNumber?: string;
  dealId?: string;
  dealTitle?: string;
  accountId?: string;
  accountName: string;
  contactId?: string;
  contactName?: string;
  leadUniqueId?: string;
  ownerName?: string;
  orderDate?: string;
  issueDate?: string;
  deliveryDate: string;
  billingAddress?: string;
  shippingAddress?: string;
  shippingMethod?: string;
  currency?: string;
  exchangeRate?: number;
  paymentTerms?: string;
  notes?: string;
  taxMode?: TaxMode;
  lineItems?: FinancialLineItem[];
  subtotalAmount?: number;
  discountTotal?: number;
  taxableAmount?: number;
  vatAmount?: number;
  totalAmount: number;
  status: 'قيد التجهيز' | 'قيد التأكيد' | 'قيد التنفيذ' | 'تسليم جزئي' | 'مؤهل' | 'مكتملة' | 'مؤجلة' | 'ملغي';
}

export interface Invoice {
  id: string;
  ownerId: string;
  org_id?: string;
  invoiceNumber: string;
  invoiceType?: 'فاتورة ضريبية (B2B)' | 'فاتورة ضريبية مبسطة (B2C)' | 'إشعار دائن';
  salesOrderId?: string;
  salesOrderNumber?: string;
  orderId?: string;
  quoteId?: string;
  quoteNumber?: string;
  dealId?: string;
  dealTitle?: string;
  accountId?: string;
  accountName: string;
  contactId?: string;
  contactName?: string;
  leadUniqueId?: string;
  ownerName?: string;
  issueDate?: string;
  supplyDate?: string;
  dueDate: string;
  sellerName?: string;
  sellerCrNumber?: string;
  sellerVatNumber?: string;
  sellerAddress?: string;
  buyerVatNumber?: string;
  buyerAddress?: string;
  bankName?: string;
  ibanNumber?: string;
  currency?: string;
  exchangeRate?: number;
  taxMode?: TaxMode;
  lineItems?: FinancialLineItem[];
  subtotalAmount?: number;
  discountTotal?: number;
  taxableAmount?: number;
  vatAmount?: number;
  totalAmount: number;
  totalWithVat?: number;
  paidAmount: number;
  zatcaQrBase64?: string;
  xmlContent?: string;
  zatcaHash?: string;
  zatcaStatus?: 'PHASE1_READY' | 'CLEARED' | 'REPORTED' | 'PENDING' | string;
  zatcaUuid?: string;
  zatcaPih?: string;
  zatcaSignature?: string;
  zatcaSubmittedAt?: string;
  notes?: string;
  payments?: InvoicePaymentRecord[];
  status: 'مكتملة' | 'مدفوعة' | 'مدفوعة جزئياً' | 'غير مدفوعة' | 'مؤجلة' | 'متأخرة' | 'مسودة';
}

export interface PurchaseOrder {
  id: string;
  ownerId: string;
  org_id?: string;
  poNumber: string;
  vendorName: string;
  vendorContact?: string;
  vendorEmail?: string;
  vendorPhone?: string;
  vendorVatNumber?: string;
  subject?: string;
  dealId?: string;
  dealTitle?: string;
  salesOrderId?: string;
  salesOrderNumber?: string;
  ownerName?: string;
  issueDate?: string;
  expectedDeliveryDate: string;
  deliveryAddress?: string;
  shippingAddress?: string;
  paymentTerms?: string;
  notes?: string;
  currency?: string;
  exchangeRate?: number;
  taxMode?: TaxMode;
  lineItems?: FinancialLineItem[];
  subtotalAmount?: number;
  discountTotal?: number;
  taxableAmount?: number;
  vatAmount?: number;
  totalAmount: number;
  status: 'مسودة' | 'مرسل للمورد' | 'مؤكد' | 'مستلم جزئياً' | 'مستلم بالكامل' | 'ملغي';
}

export type TouchpointChannel =
  | 'مكالمة'
  | 'اجتماع'
  | 'بريد إلكتروني'
  | 'واتساب'
  | 'إنستغرام'
  | 'موقع ويب'
  | 'حدث';

export interface Touchpoint {
  id: string;
  ownerId: string;
  org_id?: string;
  channel: TouchpointChannel;
  summary: string;
  relatedEntityType: string;
  relatedEntityId: string;
  relatedEntityName: string;
  occurredAt: string;
  timestamp?: string;
  leadId?: string;
  leadUniqueId?: string;
  campaign?: string;
  adId?: string;
  utmSource?: string;
  eventType?: string;
}

export interface InboxMessage {
  id: string;
  ownerId: string;
  org_id?: string;
  channel: 'whatsapp' | 'email' | 'chat' | 'instagram' | 'messenger';
  senderName: string;
  companyName?: string;
  subject?: string;
  body: string;
  direction: 'inbound' | 'outbound';
  unread: boolean;
  timestampLabel: string;
  leadId?: string;
  leadUniqueId?: string;
  campaign?: string;
}

export interface CrmTask {
  id: string;
  ownerId: string;
  org_id?: string;
  title: string;
  priority: 'عالية' | 'متوسطة' | 'منخفضة';
  status: 'قيد التنفيذ' | 'مكتملة' | 'مؤجلة';
  dueDate: string;
  relatedTo: string;
  assignedToName: string;
  dealId?: string;
  leadId?: string;
  leadUniqueId?: string;
}

export interface BlueprintStageRequirementConfig {
  requireFinalAmount?: boolean;
  requireDiscountPercent?: boolean;
  requireContractPdf?: boolean;
  requireLossReason?: boolean;
  requireNextStep?: boolean;
  checklistItems?: string[];
}

export interface Blueprint {
  id: string;
  ownerId: string;
  org_id?: string;
  name: string;
  module: string;
  active: boolean;
  stagesCount: number;
  description?: string;
  stageSteps?: string[];
  stageRequirements?: Record<string, BlueprintStageRequirementConfig>;
}

export interface QuickReplyTemplate {
  id: string;
  command: string;
  label: string;
  template: string;
  module?: 'leads' | 'contacts' | 'deals' | 'all';
}

export interface WorkflowRule {
  id: string;
  ownerId: string;
  org_id?: string;
  name: string;
  module: string;
  trigger: string;
  actionSummary: string;
  active: boolean;
  executionsCount: number;
}

export interface RecycleBinItem {
  id: string;
  ownerId: string;
  org_id?: string;
  entityType: string;
  originalId: string;
  displayName: string;
  deletedBy: string;
  deletedAtLabel: string;
  expiresInDays: number;
  payloadJson?: string;
}

export interface SignalNotification {
  id: string;
  org_id?: string;
  title: string;
  description: string;
  category: 'deal' | 'lead' | 'task' | 'system' | 'email' | 'case' | 'webform';
  timeLabel: string;
  unread: boolean;
  route: string;
}

export type MetaConnectionStatus = 'connected' | 'reconnect_required';

export interface MetaConnection {
  id: string;
  ownerId: string;
  org_id: string;
  fb_user_id: string;
  fb_user_name?: string;
  long_lived_token_enc: string; // AES-256 encrypted
  token_expires_at: string;
  status: MetaConnectionStatus;
  scopes?: string[];
  last_error_message?: string;
}

export interface MetaPage {
  id: string;
  ownerId: string;
  org_id: string;
  page_id: string;
  page_name: string;
  ig_account_id: string;
  waba_id: string;
  phone_number_id: string;
  page_token_enc: string; // AES-256 encrypted
  subscribed_fields: string[]; // ['leadgen', 'messages']
}

export interface MetaFieldMapping {
  id: string;
  ownerId: string;
  org_id: string;
  form_id: string;
  form_name?: string;
  page_id?: string;
  mappings: Record<string, string>;
  store_extra_in?: 'custom_values' | 'notes';
}

export type MetaWebhookLogStatus = 'queued' | 'processed' | 'failed';

export interface MetaWebhookLog {
  id: string;
  ownerId: string;
  org_id: string;
  event_id: string; // for idempotency
  event_type: string;
  status: MetaWebhookLogStatus;
  retry_count: number;
  error_message?: string;
  payload_summary?: string;
  lead_unique_id?: string;
  created_at: string;
}

export interface WhatsAppTemplateButton {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'OPT_OUT';
  text: string;
  url?: string;
  phone_number?: string;
}

export interface WhatsAppTemplate {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  language: string;
  header_type: 'NONE' | 'TEXT' | 'IMAGE' | 'DOCUMENT';
  header_content?: string;
  body_text: string;
  footer_text?: string;
  buttons?: WhatsAppTemplateButton[];
  status: 'approved' | 'pending' | 'rejected';
  created_at: string;
}

export interface WhatsAppCampaign {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  template_id: string;
  template_name: string;
  target_audience: 'all' | 'segment' | 'filter';
  cooldown_days: number;
  exclude_past_campaign_ids: string[];
  prevent_duplicate_sends: boolean;
  exclude_opt_out: boolean;
  daily_batch_limit: number;
  scheduled_at: string;
  ab_testing_enabled: boolean;
  ab_template_b_id?: string;
  status: 'draft' | 'scheduled' | 'running' | 'completed' | 'paused';
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  replied_count: number;
  created_at: string;
}

export interface CampaignLog {
  id: string;
  ownerId: string;
  org_id: string;
  campaign_id: string;
  template_id: string;
  contact_id?: string;
  lead_id?: string;
  recipient_phone: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'replied' | 'opt_out';
  sent_at: string;
}

export interface CampaignBatch {
  id: string;
  ownerId: string;
  org_id: string;
  campaign_id: string;
  batch_index: number;
  total_batches: number;
  size: number;
  status: 'pending' | 'processing' | 'completed';
  scheduled_for: string;
}

export interface CustomFunction {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  apiName: string;
  language: 'javascript' | 'python';
  triggerType: 'workflow' | 'custom_button' | 'cron' | 'webhook';
  code: string;
  description?: string;
  isActive: boolean;
  updatedAt: string;
}

export interface OrgSecret {
  id: string;
  org_id: string;
  keyName: string;
  encryptedValue: string;
  updatedAt: string;
}

export interface FunctionExecutionLog {
  id: string;
  org_id: string;
  functionId: string;
  functionName: string;
  triggerType: string;
  status: 'success' | 'failed' | 'timeout';
  durationMs: number;
  memoryMb: number;
  inputPayload: any;
  outputResult: any;
  consoleLogs: string[];
  executedAt: string;
}

export type BlueprintProcess = Blueprint;
export type CustomFieldDefinition = CustomField;
export type PermissionProfile = CrmProfile;
export type RoleHierarchyNode = CrmRole;

// ============================================================================
// Sales Cadences (تسلسلات المتابعة الآلية)
// ============================================================================

export type CadenceTargetModule = 'leads' | 'contacts' | 'deals';
export type CadenceStatus = 'active' | 'paused';
export type CadenceStepChannel = 'whatsapp' | 'call_task' | 'email' | 'status_alert';
export type CadenceStepCondition = 'immediate' | 'if_no_reply' | 'always';
export type CadenceEnrollmentStatus = 'active' | 'replied' | 'completed' | 'exited' | 'paused';

export interface CadenceStep {
  id: string;
  order: number;
  dayOffset: number;
  delayHours: number;
  timingLabel: string;
  condition: CadenceStepCondition;
  channel: CadenceStepChannel;
  title: string;
  description?: string;
  templateId?: string;
  templateName?: string;
  messagePreview?: string;
  taskTitle?: string;
  targetStatusOnTrigger?: string;
}

export interface CadenceTriggerRule {
  mode: 'auto_and_manual' | 'manual_only';
  targetModule: CadenceTargetModule;
  field: string;
  operator: 'equals' | 'contains';
  value: string;
  label: string;
}

export interface CadenceExitRules {
  exitOnWhatsappOrInstagramReply: boolean;
  exitOnStageQualifiedOrClosed: boolean;
  exitOnOptOut: boolean;
}

export interface Cadence {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  description?: string;
  targetModule: CadenceTargetModule;
  status: CadenceStatus;
  triggerRule: CadenceTriggerRule;
  steps: CadenceStep[];
  exitRules: CadenceExitRules;
  createdAt?: string;
  updatedAt?: string;
}

export interface CadenceEnrollment {
  id: string;
  ownerId: string;
  org_id: string;
  cadence_id: string;
  entity_type: CadenceTargetModule;
  entity_id: string;
  entity_name: string;
  entity_unique_id?: string;
  entity_phone?: string;
  entity_email?: string;
  status: CadenceEnrollmentStatus;
  current_step_order: number;
  enrolled_at: string;
  last_step_at?: string;
  next_step_due_at?: string;
  replied: boolean;
  replied_channel?: 'whatsapp' | 'instagram' | 'email' | 'phone';
  exit_reason?: string;
  exited_at?: string;
  enrolled_by?: string;
}

// ============================================================================
// AI Sales Agent & Chat Copilot (وكيل المبيعات الذكي ومساعد المحادثات)
// ============================================================================

export type AiAgentTone = 'gulf_professional' | 'formal_arabic' | 'friendly_concise';
export type AiAgentChannel = 'whatsapp' | 'instagram' | 'messenger';
export type AiConversationMode = 'manual' | 'ai_agent';
export type AiSentiment = 'hot' | 'interested' | 'hesitant';
export type AiAutoResponderScope = 'after_hours' | 'initial_reply' | 'always';

export interface AiKnowledgeProduct {
  id: string;
  name: string;
  priceLabel: string;
  summary: string;
}

export interface AiPricingFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface AiHandoverRules {
  onHighBuyingIntent: boolean;
  onDiscountRequest: boolean;
  onExplicitHumanRequest: boolean;
  assignViaRoundRobin: boolean;
}

export interface AiAgentConfig {
  id: string;
  ownerId: string;
  org_id: string;
  autoResponderEnabled: boolean;
  autoResponderScope: AiAutoResponderScope;
  enabledChannels: {
    whatsapp: boolean;
    instagram: boolean;
    messenger: boolean;
  };
  tone: AiAgentTone;
  companyDescription: string;
  products: AiKnowledgeProduct[];
  pricingFaq: AiPricingFaqItem[];
  handoverRules: AiHandoverRules;
  conversationModes: Record<string, AiConversationMode>;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiConversationSummary {
  id: string;
  ownerId: string;
  org_id: string;
  conversation_key: string;
  entity_type?: 'leads' | 'contacts' | 'deals' | 'inbox';
  entity_id?: string;
  entity_name?: string;
  channel: string;
  requirements: string;
  budget_or_size: string;
  next_step: string;
  sentiment: AiSentiment;
  source_engine: 'gemini' | 'local_kb_fallback';
  message_count: number;
  generated_at: string;
  createdAt?: string;
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// Two-Way Email Sync & Email Signals (email_connections, email_messages, email_templates)
// ---------------------------------------------------------------------------
export type EmailProviderType = 'gmail' | 'microsoft365' | 'custom_imap_smtp';
export type EmailSharingMode = 'team_shared' | 'private_only';
export type EmailTemplateCategory = 'quotes' | 'follow_up' | 'onboarding' | 'general';

export interface EmailConnection {
  id: string;
  ownerId: string;
  org_id: string;
  user_id: string;
  user_name: string;
  provider: EmailProviderType;
  account_email: string;
  from_name: string;
  imap_host: string;
  imap_port: number;
  imap_username: string;
  imap_use_ssl: boolean;
  imap_folder: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  smtp_use_tls: boolean;
  encrypted_imap_secret?: string;
  encrypted_smtp_secret?: string;
  encrypted_oauth_token?: string;
  has_credentials: boolean;
  email_signature: string;
  sharing_mode: EmailSharingMode;
  sync_enabled: boolean;
  sync_interval_minutes: number;
  status: 'connected' | 'disconnected' | 'error';
  last_synced_at?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmailTemplate {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  category: EmailTemplateCategory;
  subject: string;
  body_text: string;
  variables: string[];
  created_by_name?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrackedEmailMessage {
  id: string;
  ownerId: string;
  org_id: string;
  lead_uid: string;
  lead_id?: string;
  contact_id?: string;
  deal_id?: string;
  customer_name?: string;
  direction: 'inbound' | 'outbound';
  from_email: string;
  to_email: string;
  cc_email?: string;
  bcc_email?: string;
  subject: string;
  body_text: string;
  body_html?: string;
  attached_quote_id?: string;
  attached_quote_number?: string;
  attached_quote_amount?: number;
  tracking_enabled: boolean;
  tracking_pixel_url?: string;
  tracked_link_url?: string;
  open_count: number;
  click_count: number;
  last_opened_at?: string;
  last_clicked_at?: string;
  sharing_mode: EmailSharingMode;
  sender_user_id: string;
  folder: string;
  status: 'received' | 'sent' | 'queued' | 'failed';
  message_id_header?: string;
  in_reply_to?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface EmailTrackingEvent {
  eventId: string;
  emailId: string;
  org_id: string;
  eventType: 'open' | 'click';
  lead_uid?: string;
  lead_id?: string;
  contact_id?: string;
  deal_id?: string;
  customer_name?: string;
  subject?: string;
  has_quote_attachment?: boolean;
  quote_number?: string;
  target_url?: string;
  open_count: number;
  click_count: number;
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// Step 4: Webforms Builder, Support Cases & SLA Management, Public Customer Portal
// ---------------------------------------------------------------------------
export type WebformType = 'web_to_lead' | 'web_to_case';
export type WebformFieldType = 'text' | 'email' | 'phone' | 'textarea' | 'select';
export type WebformAssignmentMode = 'round_robin' | 'specific_owner';

export interface WebformFieldConfig {
  id: string;
  label: string;
  api_name: string;
  field_type: WebformFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface WebformDefinition {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  form_type: WebformType;
  description?: string;
  active: boolean;
  fields: WebformFieldConfig[];
  assignment_mode: WebformAssignmentMode;
  assigned_owner_name?: string;
  auto_response_email: boolean;
  auto_response_whatsapp: boolean;
  auto_response_message?: string;
  thank_you_message: string;
  redirect_url?: string;
  honeypot_enabled: boolean;
  primary_color?: string;
  submissions_count: number;
  last_submitted_at?: string;
  createdAt: string;
  updatedAt: string;
}

export type CaseStatus = 'جديدة' | 'قيد المعالجة' | 'بانتظار العميل' | 'تم الحل' | 'مغلقة';
export type CasePriority = 'عاجلة' | 'عالية' | 'متوسطة' | 'منخفضة';
export type CaseOrigin = 'webform' | 'portal' | 'whatsapp' | 'meta_chat' | 'email' | 'phone' | 'manual';

export interface SupportCase {
  id: string;
  ownerId: string;
  org_id: string;
  case_number: string; // e.g. CS-10421
  subject: string;
  description: string;
  status: CaseStatus;
  priority: CasePriority;
  origin: CaseOrigin;
  category?: string;
  contact_id?: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  account_id?: string;
  account_name?: string;
  deal_id?: string;
  deal_title?: string;
  lead_unique_id?: string; // RWQ-xxxxx if linked
  owner_name: string;
  sla_due_at: string; // ISO timestamp
  sla_breached: boolean;
  sla_escalated_at?: string;
  resolved_at?: string;
  createdAt: string;
  updatedAt: string;
}

export type CaseCommentVisibility = 'public_reply' | 'internal_note';
export type CaseCommentAuthorRole = 'agent' | 'customer' | 'system';

export interface CaseComment {
  id: string;
  ownerId: string;
  org_id: string;
  case_id: string;
  customer_email?: string;
  author_name: string;
  author_role: CaseCommentAuthorRole;
  visibility: CaseCommentVisibility;
  body: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SlaPolicyTargets {
  عاجلة: number; // hours, default 2
  عالية: number; // hours, default 4
  متوسطة: number; // hours, default 24
  منخفضة: number; // hours, default 48
}

export interface SlaPolicy {
  id: string;
  ownerId: string;
  org_id: string;
  name: string;
  active: boolean;
  targets_hours: SlaPolicyTargets;
  auto_escalate_on_breach: boolean;
  escalation_owner_name: string;
  warning_threshold_percent: number; // e.g. 75%
  createdAt: string;
  updatedAt: string;
}

export interface PortalCustomerQuoteSummary {
  id: string;
  quoteNumber: string;
  subject: string;
  accountName: string;
  validUntil: string;
  totalAmount: number;
  currency: string;
  status: string;
}

export interface PortalCustomerInvoiceSummary {
  id: string;
  invoiceNumber: string;
  accountName: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  currency: string;
  status: string;
}

export interface PortalCustomerBundle {
  org_id: string;
  org_name: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  contact_id?: string;
  account_id?: string;
  account_name?: string;
  cases: SupportCase[];
  commentsByCaseId: Record<string, CaseComment[]>;
  quotes: PortalCustomerQuoteSummary[];
  invoices: PortalCustomerInvoiceSummary[];
}

// ==========================================
// Step 5: Cloud Telephony & AI Business Card OCR
// ==========================================

export type TelephonyProvider =
  | 'simulated_softphone'
  | 'twilio'
  | 'unifonic_voice'
  | 'generic_sip_webrtc';

export type CallDirection = 'outbound' | 'inbound';

export type CallDisposition =
  | 'تم الرد - مهتم'
  | 'لا يوجد رد'
  | 'مشغول'
  | 'طلب معاودة الاتصال'
  | 'رقم خاطئ';

export type CallRecordType = 'lead' | 'contact' | 'account' | 'deal' | 'case' | 'unknown';

export interface TelephonyConfig {
  id: string;
  ownerId: string;
  org_id: string;
  provider: TelephonyProvider;
  enabled: boolean;
  display_name: string;
  caller_id_number: string;
  sip_domain?: string;
  sip_username?: string;
  account_sid?: string;
  unifonic_app_sid?: string;
  webhook_url?: string;
  has_credentials: boolean;
  credential_hint?: string;
  encrypted_secret_blob?: string;
  record_calls: boolean;
  auto_log_calls: boolean;
  screen_pop_enabled: boolean;
  status: 'connected' | 'disconnected' | 'error';
  last_tested_at?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CallLog {
  id: string;
  ownerId: string;
  org_id: string;
  record_id?: string;
  record_type: CallRecordType;
  record_name: string;
  lead_unique_id?: string;
  phone_number: string;
  direction: CallDirection;
  duration_sec: number;
  disposition: CallDisposition;
  notes?: string;
  recording_url?: string;
  provider: TelephonyProvider;
  owner_id: string;
  owner_name: string;
  follow_up_task_id?: string;
  created_at: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActiveCallSession {
  callId: string;
  direction: CallDirection;
  status: 'ringing' | 'active' | 'ended';
  phone_number: string;
  record_id?: string;
  record_type: CallRecordType;
  record_name: string;
  lead_unique_id?: string;
  company_name?: string;
  startedAtMs: number;
  connectedAtMs?: number;
  durationSec: number;
  isMuted: boolean;
  isOnHold: boolean;
  disposition: CallDisposition;
  notes: string;
  recordingEnabled: boolean;
  followUpTaskCreated?: boolean;
}

export interface BusinessCardScanResult {
  fullName: string;
  phone: string;
  email: string;
  company: string;
  jobTitle: string;
  city: string;
  notes: string;
  confidence: number;
  source: 'gemini_vision' | 'preview_demo_fallback';
}
