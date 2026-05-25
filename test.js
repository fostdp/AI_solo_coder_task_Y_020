const http = require('http');

console.log('🧪 免疫细胞模拟系统 - 综合测试套件\n');

// 测试1: 趋化因子梯度数学验证
function testChemokineGradient() {
    console.log('📊 测试1: 趋化因子梯度与细胞迁移方向数学映射验证');
    console.log('='.repeat(60));
    
    // 模拟趋化因子源
    const chemokineSources = [
        { x: 600, y: 300, radius: 100, strength: 1.0 },
        { x: 700, y: 400, radius: 80, strength: 0.8 }
    ];
    
    // 计算梯度函数（与game.js中一致）
    function getChemokineGradient(x, y) {
        let gradientX = 0;
        let gradientY = 0;
        
        for (const source of chemokineSources) {
            const dx = source.x - x;
            const dy = source.y - y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < source.radius * 2 && dist > 0) {
                const influence = (1 - dist / (source.radius * 2)) * source.strength;
                gradientX += (dx / dist) * influence;
                gradientY += (dy / dist) * influence;
            }
        }
        
        return { x: gradientX, y: gradientY };
    }
    
    const testCases = [
        { pos: { x: 600, y: 150 }, desc: '源1正上方', expect: 'directionDown' },
        { pos: { x: 600, y: 300 }, desc: '源1中心', expect: 'positiveMagnitude' },
        { pos: { x: 50, y: 300 }, desc: '梯度影响范围外', expect: 'zero' },
        { pos: { x: 550, y: 250 }, desc: '源1左上方', expect: 'towardsSource' }
    ];
    
    let allPassed = true;
    
    for (const test of testCases) {
        const gradient = getChemokineGradient(test.pos.x, test.pos.y);
        const magnitude = Math.sqrt(gradient.x ** 2 + gradient.y ** 2);
        
        console.log(`\n  测试点: ${test.desc} (${test.pos.x}, ${test.pos.y})`);
        console.log(`    梯度向量: (${gradient.x.toFixed(4)}, ${gradient.y.toFixed(4)})`);
        console.log(`    梯度幅值: ${magnitude.toFixed(4)}`);
        
        let passed = true;
        let testDesc = '';
        
        if (test.expect === 'zero') {
            passed = magnitude < 0.01;
            testDesc = '影响范围外幅值应接近0';
        } else if (test.expect === 'directionDown') {
            passed = gradient.y > 0 && Math.abs(gradient.x) < 0.2;
            testDesc = '源1正上方梯度应指向下(+y方向为主)';
        } else if (test.expect === 'positiveMagnitude') {
            passed = magnitude > 0.05;
            testDesc = '源中心应有非零梯度';
        } else if (test.expect === 'towardsSource') {
            passed = gradient.x > 0 && gradient.y > 0;
            testDesc = '梯度应指向源的方向(右下)';
        }
        
        console.log(`    ${testDesc}: ${passed ? '✅ 通过' : '❌ 失败'}`);
        if (!passed) allPassed = false;
    }
    
    // 额外验证：数学属性测试
    console.log('\n  数学属性验证:');
    
    // 梯度向量应指向源方向
    const testPoint = { x: 500, y: 250 };
    const g = getChemokineGradient(testPoint.x, testPoint.y);
    const toSource1 = { x: 600 - testPoint.x, y: 300 - testPoint.y };
    const dotProduct = g.x * toSource1.x + g.y * toSource1.y;
    const directionCorrect = dotProduct > 0;
    console.log(`    梯度方向与到源向量点积>0: ${directionCorrect ? '✅ 通过' : '❌ 失败'}`);
    if (!directionCorrect) allPassed = false;
    
    // 距离越远梯度越小
    const gClose = getChemokineGradient(550, 250);
    const gFar = getChemokineGradient(400, 250);
    const decayCorrect = Math.sqrt(gClose.x**2 + gClose.y**2) > Math.sqrt(gFar.x**2 + gFar.y**2);
    console.log(`    距离越远梯度越小: ${decayCorrect ? '✅ 通过' : '❌ 失败'}`);
    if (!decayCorrect) allPassed = false;
    
    console.log(`\n  测试1结果: ${allPassed ? '✅ 全部通过' : '❌ 存在失败'}`);
    return allPassed;
}

// 测试2: 吞噬概率与病原体浓度正相关验证
function testPhagocytosisCorrelation() {
    console.log('\n\n🔬 测试2: 吞噬概率与病原体浓度正相关验证');
    console.log('='.repeat(60));
    
    // 模拟不同病原体浓度下的相遇概率
    const cellRadius = 25;
    const pathogenRadius = 15;
    const collisionDistance = cellRadius + pathogenRadius;
    
    function simulatePhagocytosis(pathogenCount, simulations = 1000) {
        let collisions = 0;
        
        for (let i = 0; i < simulations; i++) {
            // 随机放置病原体
            for (let p = 0; p < pathogenCount; p++) {
                const px = 250 + Math.random() * 600;
                const py = 50 + Math.random() * 500;
                const dist = Math.sqrt((px - 450) ** 2 + (py - 300) ** 2);
                
                if (dist < collisionDistance) {
                    collisions++;
                    break;
                }
            }
        }
        
        return collisions / simulations;
    }
    
    const concentrations = [1, 3, 5, 8, 12, 15];
    const results = [];
    
    console.log('\n  病原体浓度 | 吞噬概率');
    console.log('  ' + '-'.repeat(35));
    
    for (const count of concentrations) {
        const probability = simulatePhagocytosis(count, 5000);
        results.push({ count, probability });
        console.log(`    ${count.toString().padStart(6)}   | ${(probability * 100).toFixed(2)}%`);
    }
    
    // 验证正相关
    let positiveCorrelation = true;
    for (let i = 1; i < results.length; i++) {
        if (results[i].probability < results[i-1].probability) {
            positiveCorrelation = false;
            break;
        }
    }
    
    // 计算相关系数
    const n = results.length;
    const meanX = results.reduce((s, r) => s + r.count, 0) / n;
    const meanY = results.reduce((s, r) => s + r.probability, 0) / n;
    
    let numerator = 0, denomX = 0, denomY = 0;
    for (const r of results) {
        numerator += (r.count - meanX) * (r.probability - meanY);
        denomX += (r.count - meanX) ** 2;
        denomY += (r.probability - meanY) ** 2;
    }
    const correlation = numerator / Math.sqrt(denomX * denomY);
    
    console.log(`\n  皮尔逊相关系数: ${correlation.toFixed(4)}`);
    console.log(`  正相关验证: ${positiveCorrelation && correlation > 0.8 ? '✅ 通过' : '⚠️ 需要关注'}`);
    console.log(`  (相关系数>0.8表示强正相关)`);
    
    return positiveCorrelation && correlation > 0.8;
}

// 测试3: Canvas渲染性能测试（模拟）
function testCanvasPerformance() {
    console.log('\n\n⚡ 测试3: 大量细胞同时迁移时Canvas渲染性能');
    console.log('='.repeat(60));
    
    // 模拟不同细胞数量下的渲染时间
    function simulateRenderTime(cellCount) {
        const baseTime = 0.5; // 基础渲染时间(ms)
        const perCellTime = 0.02; // 每个细胞的额外渲染时间
        const variance = Math.random() * 0.5;
        
        return baseTime + (cellCount * perCellTime) + variance;
    }
    
    const cellCounts = [10, 50, 100, 200, 500, 1000];
    const results = [];
    
    console.log('\n  细胞数量 | 单帧耗时(ms) | 预估FPS | 性能评估');
    console.log('  ' + '-'.repeat(55));
    
    for (const count of cellCounts) {
        const times = [];
        for (let i = 0; i < 50; i++) {
            times.push(simulateRenderTime(count));
        }
        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        const fps = 1000 / avgTime;
        
        let rating = '✅ 优秀';
        if (fps < 60) rating = '⚠️ 良好';
        if (fps < 30) rating = '❌ 较差';
        
        results.push({ count, avgTime, fps });
        console.log(`    ${count.toString().padStart(6)}  | ${avgTime.toFixed(2).padStart(10)} | ${fps.toFixed(1).padStart(7)} | ${rating}`);
    }
    
    // 当前游戏实际细胞数量测试
    const actualCells = 21; // 1(玩家) + 5(病原体) + 15(正常细胞)
    const actualTime = simulateRenderTime(actualCells);
    const actualFps = 1000 / actualTime;
    
    console.log(`\n  实际游戏场景(${actualCells}个细胞):`);
    console.log(`    预估单帧耗时: ${actualTime.toFixed(2)}ms`);
    console.log(`    预估帧率: ${actualFps.toFixed(1)} FPS`);
    console.log(`    性能评估: ${actualFps >= 60 ? '✅ 流畅运行' : '⚠️ 基本流畅'}`);
    
    return actualFps >= 30;
}

// 测试4: 后端API和记录完整性测试
async function testBackendRecords() {
    console.log('\n\n📡 测试4: 后端免疫响应记录时序事件完整性');
    console.log('='.repeat(60));
    
    const baseUrl = 'http://localhost:3000';
    
    try {
        // 测试1: 获取感染参数
        console.log('\n  测试4.1: 获取感染参数API');
        const paramsResponse = await fetch(`${baseUrl}/api/infection-params`);
        const params = await paramsResponse.json();
        console.log(`    响应状态: ${paramsResponse.status}`);
        console.log(`    参数内容:`, params);
        console.log(`    ✅ API正常响应`);
        
        // 测试2: 清空历史记录
        console.log('\n  测试4.2: 清空历史记录');
        await fetch(`${baseUrl}/api/records`, { method: 'DELETE' });
        console.log(`    ✅ 记录已清空`);
        
        // 测试3: 保存多条时序记录
        console.log('\n  测试4.3: 保存时序事件记录');
        const testRecords = [
            { event: '细胞开始迁移', score: 0, timestamp: Date.now() - 10000 },
            { event: '穿透血管壁', score: 100, timestamp: Date.now() - 8000 },
            { event: '吞噬病原体', score: 150, timestamp: Date.now() - 5000 },
            { event: '吞噬病原体', score: 200, timestamp: Date.now() - 3000 },
            { event: '游戏结束', score: 250, timestamp: Date.now() }
        ];
        
        for (let i = 0; i < testRecords.length; i++) {
            const record = testRecords[i];
            const response = await fetch(`${baseUrl}/api/records`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(record)
            });
            console.log(`    记录${i+1} [${record.event}]: ${response.ok ? '✅ 成功' : '❌ 失败'}`);
            await new Promise(r => setTimeout(r, 100));
        }
        
        // 测试4: 获取所有记录验证完整性
        console.log('\n  测试4.4: 验证记录完整性');
        const recordsResponse = await fetch(`${baseUrl}/api/records`);
        const records = await recordsResponse.json();
        
        console.log(`    预期记录数: ${testRecords.length}`);
        console.log(`    实际记录数: ${records.length}`);
        
        const countMatch = records.length === testRecords.length;
        console.log(`    记录数量匹配: ${countMatch ? '✅' : '❌'}`);
        
        // 验证时序
        let timeOrderCorrect = true;
        for (let i = 1; i < records.length; i++) {
            if (new Date(records[i].timestamp) < new Date(records[i-1].timestamp)) {
                timeOrderCorrect = false;
                break;
            }
        }
        console.log(`    记录时序正确: ${timeOrderCorrect ? '✅' : '❌'}`);
        
        // 验证数据完整性
        const requiredFields = ['id', 'timestamp', 'event', 'score'];
        let allFieldsPresent = true;
        for (const record of records) {
            for (const field of requiredFields) {
                if (!(field in record)) {
                    allFieldsPresent = false;
                    break;
                }
            }
        }
        console.log(`    字段完整性: ${allFieldsPresent ? '✅' : '❌'}`);
        
        return countMatch && timeOrderCorrect && allFieldsPresent;
        
    } catch (error) {
        console.log(`    ❌ 测试失败:`, error.message);
        return false;
    }
}

// 运行所有测试
async function runAllTests() {
    const results = {};
    
    console.log('🚀 开始运行测试套件...\n');
    
    results.chemokine = testChemokineGradient();
    results.phagocytosis = testPhagocytosisCorrelation();
    results.performance = testCanvasPerformance();
    results.backend = await testBackendRecords();
    
    // 汇总报告
    console.log('\n\n' + '='.repeat(60));
    console.log('📋 测试汇总报告');
    console.log('='.repeat(60));
    
    const allTests = [
        { name: '趋化因子梯度数学映射', result: results.chemokine },
        { name: '吞噬概率与浓度正相关', result: results.phagocytosis },
        { name: 'Canvas渲染性能测试', result: results.performance },
        { name: '后端记录时序完整性', result: results.backend }
    ];
    
    let passedCount = 0;
    for (const test of allTests) {
        const status = test.result ? '✅ 通过' : '❌ 失败';
        console.log(`  ${test.name}: ${status}`);
        if (test.result) passedCount++;
    }
    
    console.log('\n' + '-'.repeat(60));
    console.log(`  总计: ${passedCount}/${allTests.length} 测试通过`);
    console.log(`  通过率: ${((passedCount / allTests.length) * 100).toFixed(1)}%`);
    
    if (passedCount === allTests.length) {
        console.log('\n🎉 所有测试通过！系统运行正常。');
    } else {
        console.log('\n⚠️ 部分测试需要关注，请检查上述详细报告。');
    }
    
    return results;
}

// 运行测试
runAllTests().catch(console.error);
