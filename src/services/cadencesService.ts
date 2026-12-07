import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Cadence, CadenceEnrollment } from '../types/crm';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeCadencePayload(cadence: Cadence): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: cadence.ownerId,
    org_id: cadence.org_id,
    name: cadence.name.trim().slice(0, 140),
    description: cadence.description ? cadence.description.trim().slice(0, 500) : undefined,
    targetModule: cadence.targetModule,
    status: cadence.status,
    triggerRule: {
      mode: cadence.triggerRule.mode,
      targetModule: cadence.triggerRule.targetModule,
      field: cadence.triggerRule.field.slice(0, 60),
      operator: cadence.triggerRule.operator,
      value: cadence.triggerRule.value.slice(0, 120),
      label: cadence.triggerRule.label.slice(0, 160),
    },
    steps: cadence.steps.slice(0, 30).map((s, idx) => ({
      id: s.id,
      order: idx + 1,
      dayOffset: Math.max(0, Math.min(365, Math.round(Number(s.dayOffset) || 0))),
      delayHours: Math.max(0, Math.min(8760, Math.round(Number(s.delayHours) || 0))),
      timingLabel: s.timingLabel.slice(0, 100),
      condition: s.condition,
      channel: s.channel,
      title: s.title.trim().slice(0, 160),
      description: s.description ? s.description.trim().slice(0, 400) : undefined,
      templateId: s.templateId ? s.templateId.slice(0, 80) : undefined,
      templateName: s.templateName ? s.templateName.slice(0, 140) : undefined,
      messagePreview: s.messagePreview ? s.messagePreview.slice(0, 600) : undefined,
      taskTitle: s.taskTitle ? s.taskTitle.slice(0, 160) : undefined,
      targetStatusOnTrigger: s.targetStatusOnTrigger
        ? s.targetStatusOnTrigger.slice(0, 80)
        : undefined,
    })),
    exitRules: {
      exitOnWhatsappOrInstagramReply: Boolean(cadence.exitRules.exitOnWhatsappOrInstagramReply),
      exitOnStageQualifiedOrClosed: Boolean(cadence.exitRules.exitOnStageQualifiedOrClosed),
      exitOnOptOut: Boolean(cadence.exitRules.exitOnOptOut),
    },
  });
}

function sanitizeEnrollmentPayload(enrollment: CadenceEnrollment): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: enrollment.ownerId,
    org_id: enrollment.org_id,
    cadence_id: enrollment.cadence_id,
    entity_type: enrollment.entity_type,
    entity_id: enrollment.entity_id,
    entity_name: enrollment.entity_name.trim().slice(0, 160),
    entity_unique_id: enrollment.entity_unique_id
      ? enrollment.entity_unique_id.slice(0, 40)
      : undefined,
    entity_phone: enrollment.entity_phone ? enrollment.entity_phone.slice(0, 40) : undefined,
    entity_email: enrollment.entity_email ? enrollment.entity_email.slice(0, 160) : undefined,
    status: enrollment.status,
    current_step_order: Math.max(1, Math.min(30, Math.round(Number(enrollment.current_step_order) || 1))),
    enrolled_at: enrollment.enrolled_at,
    last_step_at: enrollment.last_step_at,
    next_step_due_at: enrollment.next_step_due_at,
    replied: Boolean(enrollment.replied),
    replied_channel: enrollment.replied_channel,
    exit_reason: enrollment.exit_reason ? enrollment.exit_reason.slice(0, 200) : undefined,
    exited_at: enrollment.exited_at,
    enrolled_by: enrollment.enrolled_by ? enrollment.enrolled_by.slice(0, 120) : undefined,
  });
}

export const cadencesService = {
  subscribeCadences(
    ownerId: string,
    onData: (cadences: Cadence[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'cadences'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Cadence, 'id'>),
        }));
        onData(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cadences');
      }
    );
  },

  subscribeEnrollments(
    ownerId: string,
    onData: (enrollments: CadenceEnrollment[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'cadence_enrollments'),
      where('ownerId', '==', ownerId),
      limit(300)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CadenceEnrollment, 'id'>),
        }));
        onData(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cadence_enrollments');
      }
    );
  },

  async upsertCadence(cadence: Cadence, isCreate: boolean): Promise<void> {
    try {
      const payload = sanitizeCadencePayload(cadence);
      const ref = doc(db, 'cadences', cadence.id);
      if (isCreate) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          ref,
          {
            ...payload,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      handleFirestoreError(
        err,
        isCreate ? OperationType.CREATE : OperationType.UPDATE,
        `cadences/${cadence.id}`
      );
    }
  },

  async deleteCadence(cadenceId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'cadences', cadenceId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cadences/${cadenceId}`);
    }
  },

  async seedCadencesAndEnrollments(
    cadences: Cadence[],
    enrollments: CadenceEnrollment[]
  ): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const c of cadences) {
        batch.set(doc(db, 'cadences', c.id), {
          ...sanitizeCadencePayload(c),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const e of enrollments) {
        batch.set(doc(db, 'cadence_enrollments', e.id), {
          ...sanitizeEnrollmentPayload(e),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cadences_seed_batch');
    }
  },

  async createEnrollmentsBatch(enrollments: CadenceEnrollment[]): Promise<void> {
    if (enrollments.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const e of enrollments) {
        batch.set(doc(db, 'cadence_enrollments', e.id), {
          ...sanitizeEnrollmentPayload(e),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cadence_enrollments');
    }
  },

  async updateEnrollment(enrollment: CadenceEnrollment): Promise<void> {
    try {
      const payload = sanitizeEnrollmentPayload(enrollment);
      await updateDoc(doc(db, 'cadence_enrollments', enrollment.id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `cadence_enrollments/${enrollment.id}`
      );
    }
  },
};
