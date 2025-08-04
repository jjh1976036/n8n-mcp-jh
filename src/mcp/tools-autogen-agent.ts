/**
 * AutoGen Agent MCP Tools
 * Provides MCP tools for integrating with AutoGen Agent workflows
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ToolDefinition } from '../types';
import { getAgentService } from '../services/autogen-agent-service';
import { logger } from '../utils/logger';

export const autoGenAgentTools: ToolDefinition[] = [
  // Execute AutoGen Agent Workflow
  {
    name: 'autogen_execute_workflow',
    description: 'Execute a complete AutoGen agent workflow (Collection → Processing → Action → Reporting)',
    inputSchema: {
      type: 'object',
      properties: {
        user_request: {
          type: 'string',
          description: 'The user request or task description for the agent workflow'
        },
        request_id: {
          type: 'string',
          description: 'Optional request ID for tracking the workflow'
        }
      },
      required: ['user_request']
    }
  },

  // Get Workflow Status
  {
    name: 'autogen_get_workflow_status',
    description: 'Get the current status of an AutoGen agent workflow execution',
    inputSchema: {
      type: 'object',
      properties: {
        request_id: {
          type: 'string',
          description: 'The request ID of the workflow to check'
        }
      },
      required: ['request_id']
    }
  },

  // Get All Workflow Statuses
  {
    name: 'autogen_get_all_statuses',
    description: 'Get the status of all running AutoGen agent workflows',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  },

  // Get Agent Information
  {
    name: 'autogen_get_agents_info',
    description: 'Get information about available AutoGen agents (Collector, Processor, Action Executor, Reporter)',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  },

  // Test Agent Connection
  {
    name: 'autogen_test_connection',
    description: 'Test the connection to the AutoGen agent server and verify it\'s working',
    inputSchema: {
      type: 'object',
      properties: {
        user_request: {
          type: 'string',
          description: 'Optional test request to run (defaults to AI technology trend analysis)'
        }
      },
      additionalProperties: false
    }
  },

  // Get Agent Server Configuration
  {
    name: 'autogen_get_server_config',
    description: 'Get the current AutoGen agent server configuration and connection details',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  },

  // Execute Quick Analysis
  {
    name: 'autogen_quick_analysis',
    description: 'Execute a quick analysis workflow using AutoGen agents for web information gathering and analysis',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'The topic or subject to analyze'
        },
        focus_areas: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional specific areas to focus the analysis on'
        },
        output_format: {
          type: 'string',
          enum: ['summary', 'detailed', 'actionable'],
          description: 'Desired output format for the analysis results'
        }
      },
      required: ['topic']
    }
  },

  // Format Results for N8n
  {
    name: 'autogen_format_for_n8n',
    description: 'Format AutoGen agent workflow results for use in n8n workflows',
    inputSchema: {
      type: 'object',
      properties: {
        workflow_result: {
          type: 'object',
          description: 'The raw workflow result from AutoGen agents'
        }
      },
      required: ['workflow_result']
    }
  }
];

export async function handleAutoGenAgentTool(name: string, args: any): Promise<any> {
  const agentService = getAgentService();

  try {
    switch (name) {
      case 'autogen_execute_workflow':
        logger.info(`Executing AutoGen workflow: ${args.user_request}`);
        const result = await agentService.executeWorkflow({
          user_request: args.user_request,
          request_id: args.request_id
        });
        return {
          success: true,
          workflow_result: result,
          message: `Workflow executed successfully with status: ${result.status}`,
          request_id: result.request_id
        };

      case 'autogen_get_workflow_status':
        logger.info(`Getting workflow status for: ${args.request_id}`);
        const status = await agentService.getWorkflowStatus(args.request_id);
        return {
          success: true,
          status: status,
          request_id: args.request_id
        };

      case 'autogen_get_all_statuses':
        logger.info('Getting all workflow statuses');
        const allStatuses = await agentService.getAllStatuses();
        return {
          success: true,
          statuses: allStatuses,
          total_workflows: Object.keys(allStatuses).length
        };

      case 'autogen_get_agents_info':
        logger.info('Getting agents information');
        const agentsInfo = await agentService.getAgentsInfo();
        
        if (!agentsInfo) {
          return {
            success: false,
            message: 'Unable to connect to AutoGen agent server',
            server_config: agentService.getServerConfig()
          };
        }

        return {
          success: true,
          agents: agentsInfo,
          server_config: agentService.getServerConfig()
        };

      case 'autogen_test_connection':
        logger.info('Testing AutoGen agent connection');
        const isConnected = await agentService.testConnection();
        
        if (!isConnected) {
          return {
            success: false,
            connected: false,
            message: 'Cannot connect to AutoGen agent server',
            server_config: agentService.getServerConfig()
          };
        }

        // Run test workflow if requested
        if (args.user_request) {
          const testResult = await agentService.runTest(args.user_request);
          return {
            success: true,
            connected: true,
            test_result: testResult,
            message: 'Connection test successful with workflow execution'
          };
        }

        return {
          success: true,
          connected: true,
          message: 'AutoGen agent server is reachable and healthy',
          server_config: agentService.getServerConfig()
        };

      case 'autogen_get_server_config':
        const config = agentService.getServerConfig();
        return {
          success: true,
          config: config,
          environment: {
            NODE_ENV: process.env.NODE_ENV,
            AUTOGEN_AGENT_URL: process.env.AUTOGEN_AGENT_URL
          }
        };

      case 'autogen_quick_analysis':
        logger.info(`Starting quick analysis for topic: ${args.topic}`);
        
        // Build comprehensive request
        let analysisRequest = `${args.topic}에 대한 분석`;
        
        if (args.focus_areas && args.focus_areas.length > 0) {
          analysisRequest += `. 특히 다음 영역에 집중: ${args.focus_areas.join(', ')}`;
        }
        
        const outputFormat = args.output_format || 'summary';
        analysisRequest += `. 결과는 ${outputFormat} 형태로 제공해주세요.`;

        const analysisResult = await agentService.executeWorkflow({
          user_request: analysisRequest,
          request_id: `analysis_${Date.now()}`
        });

        return {
          success: analysisResult.status === 'success',
          topic: args.topic,
          focus_areas: args.focus_areas,
          output_format: outputFormat,
          analysis_result: analysisResult,
          summary: analysisResult.workflow_summary
        };

      case 'autogen_format_for_n8n':
        logger.info('Formatting AutoGen result for n8n');
        const formattedResult = agentService.formatForN8n(args.workflow_result);
        return {
          success: true,
          n8n_formatted_result: formattedResult,
          original_status: args.workflow_result.status
        };

      default:
        throw new Error(`Unknown AutoGen agent tool: ${name}`);
    }

  } catch (error: any) {
    logger.error(`AutoGen agent tool error for ${name}:`, error);
    
    return {
      success: false,
      error: error.message,
      tool: name,
      args: args,
      timestamp: new Date().toISOString()
    };
  }
}

export default {
  tools: autoGenAgentTools,
  handler: handleAutoGenAgentTool
};