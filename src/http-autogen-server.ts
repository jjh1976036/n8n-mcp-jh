/**
 * AutoGen Agent HTTP Server Integration
 * Adds AutoGen Agent endpoints to the existing n8n-mcp HTTP server
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import { logger } from './utils/logger';
import { getAgentService, AutoGenAgentService } from './services/autogen-agent-service';

export function createAutoGenRoutes(app: express.Application) {
  const agentService = getAgentService();

  // CORS configuration for agent endpoints
  const corsOptions = {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true
  };
  app.use('/agent', cors(corsOptions));

  // Agent health check
  app.get('/agent/health', async (req: Request, res: Response): Promise<void> => {
    try {
      const isHealthy = await agentService.testConnection();
      const config = agentService.getServerConfig();

      res.json({
        status: isHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        service: 'autogen-agent-integration',
        server: config,
        connected: isHealthy
      });
    } catch (error: any) {
      logger.error('Agent health check failed:', error);
      res.status(500).json({
        status: 'error',
        message: error.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Execute agent workflow
  app.post('/agent/workflow/execute', async (req: Request, res: Response): Promise<void> => {
    try {
      const { user_request, request_id } = req.body;

      if (!user_request) {
        res.status(400).json({
          status: 'error',
          message: 'user_request 필드가 필요합니다.'
        });
        return;
      }

      logger.info(`Executing agent workflow via HTTP: ${user_request}`);
      const result = await agentService.executeWorkflow({
        user_request,
        request_id
      });

      res.json(result);

    } catch (error: any) {
      logger.error('HTTP agent workflow execution failed:', error);
      res.status(500).json({
        status: 'error',
        message: `워크플로우 실행 실패: ${error.message}`,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Get workflow status
  app.get('/agent/workflow/status/:requestId', async (req: Request, res: Response): Promise<void> => {
    try {
      const { requestId } = req.params;
      const status = await agentService.getWorkflowStatus(requestId);

      res.json(status);

    } catch (error: any) {
      logger.error(`HTTP workflow status check failed for ${req.params.requestId}:`, error);
      res.status(500).json({
        status: 'error',
        message: `상태 조회 실패: ${error.message}`,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Get all workflow statuses
  app.get('/agent/workflow/status', async (req: Request, res: Response): Promise<void> => {
    try {
      const statuses = await agentService.getAllStatuses();
      res.json(statuses);

    } catch (error: any) {
      logger.error('HTTP all statuses check failed:', error);
      res.status(500).json({
        status: 'error',
        message: `전체 상태 조회 실패: ${error.message}`,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Get agents info
  app.get('/agent/info', async (req: Request, res: Response): Promise<void> => {
    try {
      const agentsInfo = await agentService.getAgentsInfo();

      if (!agentsInfo) {
        res.status(503).json({
          status: 'error',
          message: 'AutoGen Agent 서버에 연결할 수 없습니다.'
        });
        return;
      }

      res.json({
        status: 'success',
        agents: agentsInfo,
        server: agentService.getServerConfig()
      });

    } catch (error: any) {
      logger.error('HTTP agents info retrieval failed:', error);
      res.status(500).json({
        status: 'error',
        message: `에이전트 정보 조회 실패: ${error.message}`,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Test agent workflow
  app.post('/agent/test', async (req: Request, res: Response): Promise<void> => {
    try {
      const { user_request } = req.body;
      logger.info('Running agent test via HTTP');

      const result = await agentService.runTest(user_request);

      res.json({
        status: 'success',
        message: '테스트 완료',
        result: result
      });

    } catch (error: any) {
      logger.error('HTTP agent test failed:', error);
      res.status(500).json({
        status: 'error',
        message: `테스트 실패: ${error.message}`,
        timestamp: new Date().toISOString()
      });
    }
  });

  // N8n integration endpoint - execute workflow from n8n node data
  app.post('/agent/n8n/execute', async (req: Request, res: Response): Promise<void> => {
    try {
      const nodeData = req.body;
      logger.info('Executing agent workflow from n8n node data');

      const workflowRequest = agentService.createWorkflowFromN8nData(nodeData);
      const result = await agentService.executeWorkflow(workflowRequest);
      const n8nFormattedResult = agentService.formatForN8n(result);

      res.json(n8nFormattedResult);

    } catch (error: any) {
      logger.error('N8n agent workflow execution failed:', error);
      res.status(500).json({
        success: false,
        status: 'error',
        message: `N8n 워크플로우 실행 실패: ${error.message}`,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Agent server configuration
  app.get('/agent/config', (req: Request, res: Response): void => {
    const config = agentService.getServerConfig();
    res.json({
      status: 'success',
      config: config,
      environment: {
        NODE_ENV: process.env.NODE_ENV,
        AUTOGEN_AGENT_URL: process.env.AUTOGEN_AGENT_URL
      }
    });
  });

  // Update agent server URL
  app.post('/agent/config/server', (req: Request, res: Response): void => {
    try {
      const { url } = req.body;

      if (!url) {
        res.status(400).json({
          status: 'error',
          message: 'URL이 필요합니다.'
        });
        return;
      }

      // Create new service instance with updated URL
      const newService = new AutoGenAgentService(url);
      
      res.json({
        status: 'success',
        message: '에이전트 서버 URL이 업데이트되었습니다.',
        config: newService.getServerConfig()
      });

    } catch (error: any) {
      logger.error('Agent server URL update failed:', error);
      res.status(500).json({
        status: 'error',
        message: `서버 URL 업데이트 실패: ${error.message}`
      });
    }
  });

  logger.info('AutoGen Agent HTTP routes registered');
}

export default createAutoGenRoutes;