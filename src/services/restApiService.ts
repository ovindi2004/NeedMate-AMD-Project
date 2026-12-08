import app, { auth } from '@/firebase/config';
import type { HelpRequest, RequestStatus } from '@/types/request';

const PROJECT_ID = app.options.projectId || 'needmate-15396';
const FIRESTORE_REST_BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

interface FirestoreValue {
  stringValue?: string;
  doubleValue?: number;
  integerValue?: string;
  booleanValue?: boolean;
}

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

interface FirestoreListResponse {
  documents?: FirestoreDocument[];
  nextPageToken?: string;
}

interface FirestoreErrorResponse {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

const isValidCoordinatePair = (
  latitude?: number,
  longitude?: number
): latitude is number =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude);

const readStringField = (
  fields: Record<string, FirestoreValue> | undefined,
  key: string
): string => fields?.[key]?.stringValue ?? '';

const readOptionalStringField = (
  fields: Record<string, FirestoreValue> | undefined,
  key: string
): string | undefined => fields?.[key]?.stringValue;

const readOptionalNumberField = (
  fields: Record<string, FirestoreValue> | undefined,
  key: string
): number | undefined => {
  const value = fields?.[key];
  if (!value) return undefined;

  if (typeof value.doubleValue === 'number' && Number.isFinite(value.doubleValue)) {
    return value.doubleValue;
  }

  if (typeof value.integerValue === 'string') {
    const parsed = Number(value.integerValue);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
};

const extractDocumentId = (resourceName: string): string => {
  const segments = resourceName.split('/');
  return segments[segments.length - 1] || '';
};

const normalizeStatus = (rawStatus: string): RequestStatus => {
  if (rawStatus === 'ACCEPTED' || rawStatus === 'COMPLETED') {
    return rawStatus;
  }
  return 'OPEN';
};

const mapDocumentToHelpRequest = (document: FirestoreDocument): HelpRequest => {
  const fields = document.fields;
  const latitude = readOptionalNumberField(fields, 'latitude');
  const longitude = readOptionalNumberField(fields, 'longitude');

  const mapped: HelpRequest = {
    id: extractDocumentId(document.name),
    userId: readStringField(fields, 'userId'),
    userName: readStringField(fields, 'userName'),
    title: readStringField(fields, 'title'),
    description: readStringField(fields, 'description'),
    category: readStringField(fields, 'category'),
    location: readStringField(fields, 'location'),
    neededDate: readStringField(fields, 'neededDate'),
    status: normalizeStatus(readStringField(fields, 'status')),
    createdAt: readStringField(fields, 'createdAt'),
  };

  if (isValidCoordinatePair(latitude, longitude)) {
    mapped.latitude = latitude;
    mapped.longitude = longitude;
  }

  const acceptedBy = readOptionalStringField(fields, 'acceptedBy');
  if (acceptedBy) mapped.acceptedBy = acceptedBy;

  const acceptedByName = readOptionalStringField(fields, 'acceptedByName');
  if (acceptedByName) mapped.acceptedByName = acceptedByName;

  const updatedAt = readOptionalStringField(fields, 'updatedAt');
  if (updatedAt) mapped.updatedAt = updatedAt;

  const acceptedAt = readOptionalStringField(fields, 'acceptedAt');
  if (acceptedAt) mapped.acceptedAt = acceptedAt;

  const completedAt = readOptionalStringField(fields, 'completedAt');
  if (completedAt) mapped.completedAt = completedAt;

  return mapped;
};

const mapHelpRequestToCreateFields = (
  request: HelpRequest
): Record<string, FirestoreValue> => {
  const fields: Record<string, FirestoreValue> = {
    userId: { stringValue: request.userId },
    userName: { stringValue: request.userName },
    title: { stringValue: request.title },
    description: { stringValue: request.description },
    category: { stringValue: request.category },
    location: { stringValue: request.location },
    neededDate: { stringValue: request.neededDate },
    status: { stringValue: request.status },
    createdAt: { stringValue: request.createdAt },
  };

  if (isValidCoordinatePair(request.latitude, request.longitude)) {
    fields.latitude = { doubleValue: request.latitude };
    fields.longitude = { doubleValue: request.longitude };
  }

  return fields;
};

const getAuthenticatedHeaders = async (): Promise<Record<string, string>> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required. Please sign in and try again.');
  }

  let idToken: string;
  try {
    idToken = await currentUser.getIdToken();
  } catch {
    throw new Error('Unable to retrieve your Firebase authentication token.');
  }

  if (!idToken) {
    throw new Error('Unable to obtain a valid Firebase ID token.');
  }

  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
};

const requestFirestoreRest = async <T>(
  path: string,
  options: RequestInit = {}
): Promise<T> => {
  const headers = await getAuthenticatedHeaders();

  let response: Response;
  try {
    response = await fetch(`${FIRESTORE_REST_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers as Record<string, string> | undefined),
      },
    });
  } catch {
    throw new Error(
      'Network error while connecting to Firestore REST API. Please check your connection and try again.'
    );
  }

  let parsedBody: unknown = null;
  try {
    const rawText = await response.text();
    parsedBody = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsedBody = null;
  }

  if (!response.ok) {
    const errorData = parsedBody as FirestoreErrorResponse | null;
    const apiMessage = errorData?.error?.message;

    if (response.status === 401) {
      throw new Error(
        apiMessage || 'Your session has expired. Please sign in again.'
      );
    }

    if (response.status === 403) {
      throw new Error(
        apiMessage || 'Permission denied by Firestore security rules.'
      );
    }

    throw new Error(
      apiMessage ||
        `Firestore REST API error (HTTP ${response.status}${
          response.statusText ? ` ${response.statusText}` : ''
        }).`
    );
  }

  return parsedBody as T;
};

/**
 * Retrieve help requests from Firestore using the authenticated REST API (GET).
 */
export const getHelpRequestsViaRest = async (): Promise<HelpRequest[]> => {
  const data = await requestFirestoreRest<FirestoreListResponse>(
    '/helpRequests?pageSize=100',
    { method: 'GET' }
  );

  const documents = Array.isArray(data?.documents) ? data.documents : [];
  const items = documents.map(mapDocumentToHelpRequest);

  return items.sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
};

/**
 * Create a new help request in Firestore using the authenticated REST API (POST).
 */
export const createHelpRequestViaRest = async (
  request: HelpRequest
): Promise<HelpRequest> => {
  const createdDocument = await requestFirestoreRest<FirestoreDocument>(
    '/helpRequests',
    {
      method: 'POST',
      body: JSON.stringify({
        fields: mapHelpRequestToCreateFields(request),
      }),
    }
  );

  return mapDocumentToHelpRequest(createdDocument);
};
