import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const importMeshModel = vi.fn();
let mutationReturn: any = [importMeshModel, { isLoading: false, error: null }];

vi.mock('lodash', () => ({
  capitalize: (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
}));

vi.mock('@/components/designs/lifecycle/common', () => ({
  Loading: ({ message }: any) => <div data-testid="loading">{message}</div>,
}));

let eventListener: ((event: any) => void) | null = null;

vi.mock('@sistent/sistent', () => ({
  Alert: ({ children, severity }: any) => (
    <div role="alert" data-severity={severity}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/layout/NotificationCenter', () => {
  const ctx = (require('react') as typeof import('react')).createContext({
    operationsCenterActorRef: {
      on: (_event: any, cb: (event: any) => void) => {
        eventListener = cb;
        return {
          unsubscribe: () => {
            eventListener = null;
          },
        };
      },
    },
  });
  return { NotificationCenterContext: ctx };
});

vi.mock('machines/operationsCenter', () => ({
  OPERATION_CENTER_EVENTS: {
    EVENT_RECEIVED_FROM_SERVER: 'event-received-from-server',
  },
}));

vi.mock('@/rtk-query/meshModel', () => ({
  useImportMeshModelMutation: () => mutationReturn,
}));

vi.mock('@/components/layout/NotificationCenter/formatters/model_registration', () => ({
  ModelImportedSection: ({ modelDetails }: any) => (
    <div data-testid="imported-section">{JSON.stringify(modelDetails || null)}</div>
  ),
  ModelImportMessages: ({ message }: any) => (
    <div data-testid="import-messages">{JSON.stringify(message || null)}</div>
  ),
}));

vi.mock('@/components/layout/NotificationCenter/formatters/error', () => ({
  ErrorMetadataFormatter: ({ metadata }: any) => (
    <div data-testid="error-metadata">{JSON.stringify(metadata || null)}</div>
  ),
}));

import FinishModelGenerateStep from './FinishModelGenerateStep';

describe('FinishModelGenerateStep', () => {
  beforeEach(() => {
    importMeshModel.mockReset();
    eventListener = null;
    mutationReturn = [importMeshModel, { isLoading: false, error: null }];
  });

  it('renders a Loading message capitalized while loading', () => {
    mutationReturn = [importMeshModel, { isLoading: true, error: null }];

    render(<FinishModelGenerateStep requestBody={{}} generateType="generate" />);

    expect(screen.getByTestId('loading')).toHaveTextContent('Generateing model');
  });

  it('renders a fallback error alert when an HTTP/network error occurs without a generateEvent', () => {
    mutationReturn = [
      importMeshModel,
      { isLoading: false, error: { status: 500, data: { message: 'Internal server error' } } },
    ];

    render(<FinishModelGenerateStep requestBody={{}} generateType="generate" />);

    expect(screen.getByRole('alert')).toHaveTextContent('Internal server error');
    expect(screen.queryByTestId('error-metadata')).not.toBeInTheDocument();
  });

  it('does not throw when generateEvent has no metadata on error', () => {
    mutationReturn = [
      importMeshModel,
      { isLoading: false, error: { status: 'FETCH_ERROR', error: 'Network error' } },
    ];

    render(<FinishModelGenerateStep requestBody={{}} generateType="import" />);

    act(() => {
      eventListener?.({ data: { event: { action: 'import' } } });
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Network error');
  });

  it('renders ErrorMetadataFormatter when generateEvent provides metadata.error', () => {
    mutationReturn = [importMeshModel, { isLoading: false, error: { status: 400 } }];

    render(<FinishModelGenerateStep requestBody={{}} generateType="generate" />);

    act(() => {
      eventListener?.({
        data: { event: { action: 'generate', metadata: { error: { LongDescription: ['bad'] } } } },
      });
    });

    expect(screen.getByTestId('error-metadata')).toHaveTextContent('bad');
  });

  it('renders ErrorMetadataFormatter with meshkit metadata when error carries a MeshKit payload', () => {
    mutationReturn = [
      importMeshModel,
      {
        isLoading: false,
        error: { status: 422, meshkit: { code: '1001', message: 'Invalid model schema' } },
      },
    ];

    render(<FinishModelGenerateStep requestBody={{}} generateType="generate" />);

    expect(screen.getByTestId('error-metadata')).toHaveTextContent('Invalid model schema');
  });

  it('falls back to Alert when generateEvent.metadata.error is an empty object', () => {
    mutationReturn = [
      importMeshModel,
      { isLoading: false, error: { status: 500, data: { message: 'Import failed' } } },
    ];

    render(<FinishModelGenerateStep requestBody={{}} generateType="import" />);

    act(() => {
      eventListener?.({
        data: { event: { action: 'import', metadata: { error: {} } } },
      });
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Import failed');
    expect(screen.queryByTestId('error-metadata')).not.toBeInTheDocument();
  });

  it('invokes importMeshModel on mount with the request body', () => {
    render(<FinishModelGenerateStep requestBody={{ foo: 'bar' }} generateType="generate" />);

    expect(importMeshModel).toHaveBeenCalledWith({ importBody: { foo: 'bar' } });
  });

  it('renders import messages and imported section in the success state', () => {
    render(<FinishModelGenerateStep requestBody={{}} generateType="generate" />);

    expect(screen.getByTestId('import-messages')).toBeInTheDocument();
    expect(screen.getByTestId('imported-section')).toBeInTheDocument();
  });
});
