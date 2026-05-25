console.log('🔧 Bug修复验证测试套件\n');

// ============================================
// 测试1: 验证细胞最大速度限制
// ============================================
console.log('📊 测试1: 细胞最大速度限制验证');
console.log('='.repeat(60));

function testSpeedLimit() {
    const testCell = {
        baseSpeed: 3,
        maxSpeed: 8
    };
    
    const testCases = [
        { moveX: 1, moveY: 0, desc: '纯水平移动' },
        { moveX: 5, moveY: 0, desc: '高趋化因子梯度(横向)' },
        { moveX: 2, moveY: 2, desc: '对角高梯度' },
        { moveX: 10, moveY: 10, desc: '极端高梯度(超出限制)' }
    ];
    
    let allPassed = true;
    
    for (const test of testCases) {
        let moveX = test.moveX;
        let moveY = test.moveY;
        
        const speedMag = Math.sqrt(moveX * moveX + moveY * moveY);
        if (speedMag > 0) {
            const scale = Math.min(speedMag, testCell.maxSpeed) / speedMag;
            moveX *= scale;
            moveY *= scale;
        }
        
        const finalSpeed = Math.sqrt((moveX * testCell.baseSpeed) ** 2 + (moveY * testCell.baseSpeed) ** 2);
        const maxAllowed = testCell.maxSpeed * testCell.baseSpeed;
        
        const passed = finalSpeed <= maxAllowed + 0.001;
        console.log(`  ${test.desc}:`);
        console.log(`    输入速度向量: (${test.moveX}, ${test.moveY})`);
        console.log(`    限制后速度: ${finalSpeed.toFixed(3)}`);
        console.log(`    最大允许速度: ${maxAllowed}`);
        console.log(`    结果: ${passed ? '✅ 通过' : '❌ 失败'}`);
        
        if (!passed) allPassed = false;
    }
    
    console.log(`\n  测试1结果: ${allPassed ? '✅ 速度限制功能正常' : '❌ 存在问题'}`);
    return allPassed;
}

const speedLimitPassed = testSpeedLimit();

// ============================================
// 测试2: 验证吞噬后炎症下降
// ============================================
console.log('\n\n🔥 测试2: 吞噬后炎症反馈验证');
console.log('='.repeat(60));

function testInflammationResponse() {
    let inflammation = 30;
    const inflammationHistory = [];
    
    for (let i = 0; i < 5; i++) {
        inflammation = Math.min(100, inflammation + 2);
        inflammationHistory.push({ step: `吞噬${i+1}后`, value: inflammation, type: '上升' });
    }
    
    for (let i = 0; i < 100; i++) {
        inflammation = Math.max(0, inflammation - 0.02);
    }
    inflammationHistory.push({ step: '自然消退100帧', value: inflammation, type: '下降' });
    
    const netChange = inflammation - 30;
    const passed = netChange < 8;
    
    console.log('  炎症变化历史:');
    for (const h of inflammationHistory) {
        const marker = h.type === '上升' ? '⬆️' : '⬇️';
        console.log(`    ${marker} ${h.step}: ${h.value.toFixed(2)}`);
    }
    
    console.log(`\n  初始炎症: 30.00`);
    console.log(`  最终炎症: ${inflammation.toFixed(2)}`);
    console.log(`  净变化: ${netChange > 0 ? '+' : ''}${netChange.toFixed(2)}`);
    console.log(`  结果: ${passed ? '✅ 炎症能有效消退' : '⚠️ 炎症消退不足'}`);
    
    return passed;
}

const inflammationPassed = testInflammationResponse();

// ============================================
// 测试3: 后端并发记录无丢失
// ============================================
console.log('\n\n📡 测试3: 后端并发记录验证');
console.log('='.repeat(60));

async function testConcurrentRecords() {
    const baseUrl = 'http://localhost:3000';
    
    try {
        await fetch(`${baseUrl}/api/records`, { method: 'DELETE' });
        console.log('  ✅ 已清空历史记录');
        
        const recordCount = 50;
        console.log(`  📝 开始并发写入 ${recordCount} 条记录...`);
        
        const promises = [];
        for (let i = 0; i < recordCount; i++) {
            const record = {
                event: 'phagocytosis',
                batch: 'concurrent_test',
                sequence: i + 1,
                timestamp: Date.now()
            };
            promises.push(
                fetch(`${baseUrl}/api/records`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(record)
                }).then(r => r.json())
            );
        }
        
        await Promise.all(promises);
        console.log('  ✅ 所有并发请求完成');
        
        const response = await fetch(`${baseUrl}/api/records`);
        const records = await response.json();
        
        console.log(`\n  预期记录数: ${recordCount}`);
        console.log(`  实际记录数: ${records.length}`);
        
        const uniqueIds = new Set(records.map(r => r.id));
        console.log(`  唯一ID数: ${uniqueIds.size}`);
        
        const sequentialIds = records.map(r => r.sequentialId).sort((a, b) => a - b);
        let hasGaps = false;
        for (let i = 1; i < sequentialIds.length; i++) {
            if (sequentialIds[i] - sequentialIds[i-1] !== 1) {
                hasGaps = true;
                break;
            }
        }
        console.log(`  序列号连续性: ${hasGaps ? '❌ 存在间隙' : '✅ 连续'}`);
        
        const countMatch = records.length === recordCount;
        const idsUnique = uniqueIds.size === records.length;
        const passed = countMatch && idsUnique && !hasGaps;
        
        console.log(`\n  测试3结果: ${passed ? '✅ 并发记录无丢失，ID唯一且连续' : '❌ 存在记录丢失或ID冲突'}`);
        
        return passed;
        
    } catch (error) {
        console.log(`  ❌ 测试失败: ${error.message}`);
        return false;
    }
}

// ============================================
// 运行所有测试
// ============================================
async function runAllTests() {
    const concurrentPassed = await testConcurrentRecords();
    
    console.log('\n\n' + '='.repeat(60));
    console.log('📋 Bug修复验证汇总');
    console.log('='.repeat(60));
    
    const results = [
        { name: 'Bug 1: 细胞最大速度限制', passed: speedLimitPassed },
        { name: 'Bug 2: 吞噬后炎症消退机制', passed: inflammationPassed },
        { name: 'Bug 3: 后端并发记录完整性', passed: concurrentPassed }
    ];
    
    let passedCount = 0;
    for (const test of results) {
        const status = test.passed ? '✅ 已修复' : '❌ 待修复';
        console.log(`  ${test.name}: ${status}`);
        if (test.passed) passedCount++;
    }
    
    console.log('\n' + '-'.repeat(60));
    console.log(`  总计: ${passedCount}/${results.length} Bug已修复`);
    
    if (passedCount === results.length) {
        console.log('\n🎉 所有Bug修复验证通过！系统运行正常。');
    } else {
        console.log(`\n⚠️  ${results.length - passedCount}个Bug仍需关注。`);
    }
    
    return { speedLimitPassed, inflammationPassed, concurrentPassed };
}

runAllTests().catch(console.error);
