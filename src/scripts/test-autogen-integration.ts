#!/usr/bin/env node
/**
 * Test script for AutoGen Agent integration with n8n-mcp
 * Tests both HTTP endpoints and MCP tools
 */

import { N8NDocumentationMCPServer } from '../mcp/server';
import { getAgentService } from '../services/autogen-agent-service';
import { logger } from '../utils/logger';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

interface TestResult {
  name: string;
  success: boolean;
  message: string;
  duration?: number;
  data?: any;
}

class AutoGenIntegrationTester {
  private results: TestResult[] = [];
  private mcpServer: N8NDocumentationMCPServer;

  constructor() {
    this.mcpServer = new N8NDocumentationMCPServer();
  }

  async runAllTests(): Promise<void> {
    console.log('🚀 Starting AutoGen Agent Integration Tests');
    console.log('='.repeat(60));

    // Test 1: Agent Service Connection
    await this.testAgentServiceConnection();

    // Test 2: MCP Tools
    await this.testMCPTools();

    // Test 3: HTTP Endpoints (if server is running)
    await this.testHTTPEndpoints();

    // Test 4: Full Workflow Test
    await this.testFullWorkflow();

    // Display Results
    this.displayResults();
  }

  private async testAgentServiceConnection(): Promise<void> {
    const start = Date.now();
    
    try {
      console.log('\n📡 Testing Agent Service Connection...');
      
      const agentService = getAgentService();
      const config = agentService.getServerConfig();
      
      console.log(`   URL: ${config.url}`);
      console.log(`   External: ${config.isExternal}`);
      
      const isConnected = await agentService.testConnection();
      
      this.results.push({
        name: 'Agent Service Connection',
        success: isConnected,
        message: isConnected 
          ? `Connected to AutoGen server at ${config.url}` 
          : `Failed to connect to AutoGen server at ${config.url}`,
        duration: Date.now() - start,
        data: { config, connected: isConnected }
      });
      
      if (isConnected) {
        // Get agents info if connected
        const agentsInfo = await agentService.getAgentsInfo();
        console.log(`   ✅ Agents available: ${agentsInfo ? Object.keys(agentsInfo).length : 0}`);
      } else {
        console.log('   ⚠️  AutoGen server not running or not accessible');
        console.log('   💡 Start the server with: python agent_server.py');
      }
      
    } catch (error: any) {
      this.results.push({
        name: 'Agent Service Connection',
        success: false,
        message: `Connection test failed: ${error.message}`,
        duration: Date.now() - start
      });
    }
  }

  private async testMCPTools(): Promise<void> {
    console.log('\n🛠️  Testing MCP Tools...');
    
    const toolsToTest = [
      {
        name: 'autogen_get_server_config',
        args: {},
        description: 'Get server configuration'
      },
      {
        name: 'autogen_test_connection',
        args: {},
        description: 'Test connection'
      },
      {
        name: 'autogen_get_agents_info',
        args: {},
        description: 'Get agents info'
      }
    ];

    for (const tool of toolsToTest) {
      const start = Date.now();
      
      try {
        console.log(`   Testing ${tool.name}...`);
        
        const result = await this.mcpServer.executeTool(tool.name, tool.args);
        
        this.results.push({
          name: `MCP Tool: ${tool.name}`,
          success: true,
          message: `${tool.description} - Success`,
          duration: Date.now() - start,
          data: result
        });
        
        console.log(`   ✅ ${tool.name}: OK`);
        
      } catch (error: any) {
        this.results.push({
          name: `MCP Tool: ${tool.name}`,
          success: false,
          message: `${tool.description} - Error: ${error.message}`,
          duration: Date.now() - start
        });
        
        console.log(`   ❌ ${tool.name}: ${error.message}`);
      }
    }
  }

  private async testHTTPEndpoints(): Promise<void> {
    console.log('\n🌐 Testing HTTP Endpoints...');
    
    const baseUrl = 'http://localhost:3000';
    const endpoints = [
      { path: '/agent/health', method: 'GET', description: 'Agent health check' },
      { path: '/agent/config', method: 'GET', description: 'Agent configuration' },
      { path: '/agent/info', method: 'GET', description: 'Agents information' }
    ];

    for (const endpoint of endpoints) {
      const start = Date.now();
      
      try {
        console.log(`   Testing ${endpoint.method} ${endpoint.path}...`);
        
        const response = await axios({
          method: endpoint.method.toLowerCase() as any,
          url: `${baseUrl}${endpoint.path}`,
          timeout: 5000,
          validateStatus: () => true // Accept any status code
        });

        const success = response.status < 400;
        
        this.results.push({
          name: `HTTP ${endpoint.method} ${endpoint.path}`,
          success: success,
          message: `${endpoint.description} - Status: ${response.status}`,
          duration: Date.now() - start,
          data: { status: response.status, data: response.data }
        });
        
        if (success) {
          console.log(`   ✅ ${endpoint.path}: Status ${response.status}`);
        } else {
          console.log(`   ❌ ${endpoint.path}: Status ${response.status}`);
        }
        
      } catch (error: any) {
        this.results.push({
          name: `HTTP ${endpoint.method} ${endpoint.path}`,
          success: false,
          message: `${endpoint.description} - Connection failed: ${error.message}`,
          duration: Date.now() - start
        });
        
        console.log(`   ⚠️  ${endpoint.path}: Server not running or not accessible`);
      }
    }
  }

  private async testFullWorkflow(): Promise<void> {
    console.log('\n🔄 Testing Full AutoGen Workflow...');
    
    const start = Date.now();
    
    try {
      const testRequest = 'AI 기술 트렌드 분석 - 테스트';
      console.log(`   Request: ${testRequest}`);
      
      const result = await this.mcpServer.executeTool('autogen_execute_workflow', {
        user_request: testRequest,
        request_id: `test_${Date.now()}`
      });
      
      const success = result && result.success;
      
      this.results.push({
        name: 'Full AutoGen Workflow',
        success: success,
        message: success 
          ? `Workflow executed successfully: ${result.workflow_result?.status}` 
          : `Workflow failed: ${result?.error || 'Unknown error'}`,
        duration: Date.now() - start,
        data: result
      });
      
      if (success) {
        console.log(`   ✅ Workflow Status: ${result.workflow_result?.status}`);
        console.log(`   📊 Request ID: ${result.request_id}`);
      } else {
        console.log(`   ❌ Workflow failed: ${result?.error || 'Unknown error'}`);
      }
      
    } catch (error: any) {
      this.results.push({
        name: 'Full AutoGen Workflow',
        success: false,
        message: `Workflow execution failed: ${error.message}`,
        duration: Date.now() - start
      });
      
      console.log(`   ❌ Workflow execution failed: ${error.message}`);
    }
  }

  private displayResults(): void {
    console.log('\n📊 Test Results Summary');
    console.log('='.repeat(60));
    
    const passed = this.results.filter(r => r.success).length;
    const total = this.results.length;
    const failureRate = ((total - passed) / total * 100).toFixed(1);
    
    console.log(`Total Tests: ${total}`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${total - passed}`);
    console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
    
    if (total - passed > 0) {
      console.log(`\n❌ Failed Tests:`);
      this.results
        .filter(r => !r.success)
        .forEach(r => {
          console.log(`   • ${r.name}: ${r.message}`);
        });
    }
    
    if (passed > 0) {
      console.log(`\n✅ Passed Tests:`);
      this.results
        .filter(r => r.success)
        .forEach(r => {
          console.log(`   • ${r.name}: ${r.message} (${r.duration}ms)`);
        });
    }
    
    console.log('\n💡 Setup Instructions:');
    console.log('1. Start AutoGen server: cd C:/Users/User/n8n-ag && python agent_server.py');
    console.log('2. Start n8n-mcp HTTP server: npm run build && npm run start:http');
    console.log('3. Set AUTOGEN_AGENT_URL environment variable if using custom URL');
    
    console.log('\n🎯 Integration Status:');
    if (passed === total) {
      console.log('✅ Full integration working correctly!');
    } else if (passed > total / 2) {
      console.log('⚠️  Partial integration working. Check failed tests above.');
    } else {
      console.log('❌ Integration has issues. Please fix failed tests.');
    }
  }
}

// Run tests
async function main() {
  const tester = new AutoGenIntegrationTester();
  await tester.runAllTests();
}

if (require.main === module) {
  main().catch(console.error);
}

export { AutoGenIntegrationTester };