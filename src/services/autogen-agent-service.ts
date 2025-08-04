/**
 * AutoGen Agent Service
 * Integrates n8n-ag functionality into n8n-mcp project
 */

import { logger } from '../utils/logger';
import axios from 'axios';

export interface AgentWorkflowRequest {
  user_request: string;
  request_id?: string;
}

export interface AgentWorkflowResult {
  request_id: string;
  status: 'success' | 'error' | 'running';
  message: string;
  timestamp: string;
  workflow_summary?: {
    total_steps: number;
    completed_steps: number;
    execution_time: number;
    user_request: string;
  };
  results?: {
    collection: any;
    processing: any;
    action: any;
    report: any;
  };
  error_data?: any;
}

export interface AgentInfo {
  name: string;
  description: string;
  capabilities: string[];
}

export interface AgentStatus {
  status: string;
  start_time?: string;
  current_step?: string;
  progress?: number;
  steps?: Array<{
    step: string;
    status: string;
    timestamp: string;
    message: string;
  }>;
}

export class AutoGenAgentService {
  private agentServerUrl: string;
  private isExternalServer: boolean;

  constructor(agentServerUrl?: string) {
    // Default to local n8n-ag server or external URL
    this.agentServerUrl = agentServerUrl || process.env.AUTOGEN_AGENT_URL || 'http://localhost:5000';
    this.isExternalServer = !!agentServerUrl || !!process.env.AUTOGEN_AGENT_URL;
    logger.info(`AutoGen Agent Service initialized with URL: ${this.agentServerUrl}`);
  }

  /**
   * Execute complete agent workflow
   */
  async executeWorkflow(request: AgentWorkflowRequest): Promise<AgentWorkflowResult> {
    try {
      logger.info(`Executing agent workflow: ${request.user_request}`);

      const response = await axios.post(`${this.agentServerUrl}/workflow/execute`, {
        user_request: request.user_request,
        request_id: request.request_id
      }, {
        timeout: 300000, // 5 minutes timeout
        headers: {
          'Content-Type': 'application/json'
        }
      });

      logger.info(`Agent workflow completed with status: ${response.data.status}`);
      return response.data;

    } catch (error: any) {
      logger.error('Agent workflow execution failed:', error);

      if (error.code === 'ECONNREFUSED') {
        return {
          request_id: request.request_id || `error_${Date.now()}`,
          status: 'error',
          message: `AutoGen Agent 서버에 연결할 수 없습니다. ${this.agentServerUrl}에서 서버가 실행 중인지 확인하세요.`,
          timestamp: new Date().toISOString(),
          error_data: {
            code: 'CONNECTION_REFUSED',
            url: this.agentServerUrl
          }
        };
      }

      return {
        request_id: request.request_id || `error_${Date.now()}`,
        status: 'error',
        message: `Agent 워크플로우 실행 실패: ${error.message}`,
        timestamp: new Date().toISOString(),
        error_data: {
          error: error.message,
          code: error.code
        }
      };
    }
  }

  /**
   * Get workflow status
   */
  async getWorkflowStatus(requestId: string): Promise<AgentStatus> {
    try {
      const response = await axios.get(`${this.agentServerUrl}/workflow/status/${requestId}`, {
        timeout: 10000
      });

      return response.data;

    } catch (error: any) {
      logger.error(`Failed to get workflow status for ${requestId}:`, error);
      return {
        status: 'error',
        current_step: 'status_check_failed'
      };
    }
  }

  /**
   * Get all workflow statuses
   */
  async getAllStatuses(): Promise<Record<string, AgentStatus>> {
    try {
      const response = await axios.get(`${this.agentServerUrl}/workflow/status`, {
        timeout: 10000
      });

      return response.data;

    } catch (error: any) {
      logger.error('Failed to get all workflow statuses:', error);
      return {};
    }
  }

  /**
   * Get agent information
   */
  async getAgentsInfo(): Promise<Record<string, AgentInfo> | null> {
    try {
      const response = await axios.get(`${this.agentServerUrl}/agents/info`, {
        timeout: 10000
      });

      if (response.data.status === 'success') {
        return response.data.agents;
      }

      return null;

    } catch (error: any) {
      logger.error('Failed to get agents info:', error);
      return null;
    }
  }

  /**
   * Test agent server connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.agentServerUrl}/health`, {
        timeout: 5000
      });

      return response.data.status === 'healthy';

    } catch (error) {
      logger.warn(`AutoGen Agent server connection test failed: ${this.agentServerUrl}`);
      return false;
    }
  }

  /**
   * Run test workflow
   */
  async runTest(userRequest?: string): Promise<AgentWorkflowResult> {
    const testRequest = userRequest || '인공지능 기술 동향 분석';

    try {
      const response = await axios.post(`${this.agentServerUrl}/test`, {
        user_request: testRequest
      }, {
        timeout: 120000, // 2 minutes for test
        headers: {
          'Content-Type': 'application/json'
        }
      });

      return response.data.result || response.data;

    } catch (error: any) {
      logger.error('Agent test failed:', error);

      return {
        request_id: `test_error_${Date.now()}`,
        status: 'error',
        message: `Agent 테스트 실패: ${error.message}`,
        timestamp: new Date().toISOString(),
        error_data: {
          error: error.message,
          code: error.code
        }
      };
    }
  }

  /**
   * Get server configuration
   */
  getServerConfig() {
    return {
      url: this.agentServerUrl,
      isExternal: this.isExternalServer
    };
  }

  /**
   * Format workflow result for n8n compatibility
   */
  formatForN8n(result: AgentWorkflowResult) {
    return {
      success: result.status === 'success',
      requestId: result.request_id,
      status: result.status,
      message: result.message,
      timestamp: result.timestamp,
      data: {
        summary: result.workflow_summary,
        results: result.results,
        error: result.error_data
      }
    };
  }

  /**
   * Create agent workflow from n8n data
   */
  createWorkflowFromN8nData(nodeData: any, userRequest?: string): AgentWorkflowRequest {
    const request = userRequest || nodeData.userRequest || nodeData.query || '기본 정보 수집 및 분석';

    return {
      user_request: request,
      request_id: `n8n_${nodeData.executionId || Date.now()}`
    };
  }
}

// Singleton instance
let agentService: AutoGenAgentService | null = null;

export function getAgentService(url?: string): AutoGenAgentService {
  if (!agentService) {
    agentService = new AutoGenAgentService(url);
  }
  return agentService;
}

export default AutoGenAgentService;