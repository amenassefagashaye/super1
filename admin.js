// WebSocket connection for admin
class BingoAdmin {
    constructor() {
        this.ws = null;
        this.adminId = null;
        this.isAuthenticated = false;
        this.password = 'asse2123'; // Admin password
        
        this.gameState = {
            isConnected: false,
            gameActive: false,
            calledNumbers: [],
            currentNumber: null,
            players: [],
            pendingClaims: [],
            gameCode: 'BINGO123',
            autoCall: false,
            autoCallInterval: null
        };
        
        this.init();
    }
    
    init() {
        // Generate admin ID
        this.adminId = 'admin_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Connect to WebSocket
        this.connectWebSocket();
    }
    
    connectWebSocket() {
        // Use wss for secure connection, ws for local development
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//your-deno-deploy-url.deno.dev/ws`;
        
        this.ws = new WebSocket(wsUrl);
        
        this.ws.onopen = () => {
            console.log('Connected to game server as admin');
            this.gameState.isConnected = true;
            this.updateConnectionStatus(true);
            
            // Send admin authentication
            this.sendMessage({
                type: 'authenticate',
                role: 'admin',
                adminId: this.adminId,
                password: this.password
            });
        };
        
        this.ws.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                this.handleMessage(message);
            } catch (error) {
                console.error('Error parsing message:', error);
            }
        };
        
        this.ws.onclose = () => {
            console.log('Disconnected from game server');
            this.gameState.isConnected = false;
            this.updateConnectionStatus(false);
            
            // Try to reconnect after 3 seconds
            setTimeout(() => this.connectWebSocket(), 3000);
        };
        
        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };
    }
    
    sendMessage(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        }
    }
    
    handleMessage(message) {
        switch (message.type) {
            case 'authenticated':
                this.handleAuthenticated(message);
                break;
            case 'game_state':
                this.handleGameState(message);
                break;
            case 'player_joined':
                this.handlePlayerJoined(message);
                break;
            case 'player_left':
                this.handlePlayerLeft(message);
                break;
            case 'payment_received':
                this.handlePaymentReceived(message);
                break;
            case 'win_claimed':
                this.handleWinClaimed(message);
                break;
            case 'error':
                this.showNotification(message.message);
                break;
        }
    }
    
    handleAuthenticated(message) {
        this.isAuthenticated = true;
        this.showNotification('እንኳን ወደ አስተዳዳሪ ፓነል በሰላም መጡ');
        
        // Request current game state
        this.sendMessage({
            type: 'get_game_state',
            adminId: this.adminId
        });
    }
    
    handleGameState(message) {
        this.gameState.gameActive = message.gameActive;
        this.gameState.calledNumbers = message.calledNumbers || [];
        this.gameState.currentNumber = message.currentNumber;
        this.gameState.players = message.players || [];
        this.gameState.pendingClaims = message.pendingClaims || [];
        this.gameState.totalRevenue = message.totalRevenue || 0;
        this.gameState.totalPayouts = message.totalPayouts || 0;
        
        this.updateDashboard();
        this.updatePlayersList();
        this.updateWinnerClaims();
    }
    
    handlePlayerJoined(message) {
        this.gameState.players.push(message.player);
        this.updateDashboard();
        this.updatePlayersList();
    }
    
    handlePlayerLeft(message) {
        this.gameState.players = this.gameState.players.filter(p => p.id !== message.playerId);
        this.updateDashboard();
        this.updatePlayersList();
    }
    
    handlePaymentReceived(message) {
        this.showNotification(`${message.playerName} ክፍያ አድርጓል: ${message.amount} ብር`);
        this.updateDashboard();
    }
    
    handleWinClaimed(message) {
        this.gameState.pendingClaims.push(message);
        this.updateWinnerClaims();
        this.showNotification(`የማሸነፍ ጥያቄ: ${message.playerName}`);
    }
    
    updateConnectionStatus(connected) {
        const statusEl = document.getElementById('connectionStatus');
        if (connected) {
            statusEl.classList.add('connected');
        } else {
            statusEl.classList.remove('connected');
        }
    }
    
    updateDashboard() {
        // Update player count
        document.getElementById('totalPlayers').textContent = this.gameState.players.length;
        
        // Update revenue
        const revenue = this.gameState.players.reduce((sum, player) => sum + (player.payment || 0), 0);
        document.getElementById('totalRevenue').textContent = revenue.toLocaleString();
        
        // Update game status
        document.getElementById('gameStatus').textContent = this.gameState.gameActive ? 'በመካሄድ ላይ' : 'የተዘጋ';
        document.getElementById('gameStatus').style.color = this.gameState.gameActive ? '#28a745' : '#dc3545';
        
        // Update called numbers count
        document.getElementById('calledNumbers').textContent = this.gameState.calledNumbers.length;
        
        // Update current number display
        const currentNumberEl = document.getElementById('currentNumberDisplay');
        if (this.gameState.currentNumber) {
            currentNumberEl.textContent = this.gameState.currentNumber;
            currentNumberEl.style.color = '#28a745';
        } else {
            currentNumberEl.textContent = '--';
            currentNumberEl.style.color = '#888';
        }
        
        // Update called numbers bar
        this.updateCalledNumbersBar();
        
        // Update players online
        document.getElementById('playersOnline').textContent = `👥 ${this.gameState.players.length}`;
    }
    
    updateCalledNumbersBar() {
        const barEl = document.getElementById('calledNumbersBar');
        barEl.innerHTML = '';
        
        // Show last 10 called numbers
        const recentNumbers = this.gameState.calledNumbers.slice(-10);
        recentNumbers.forEach(num => {
            const span = document.createElement('span');
            span.className = 'called-number amharic-text';
            span.textContent = num;
            barEl.appendChild(span);
        });
        
        if (recentNumbers.length === 0) {
            barEl.innerHTML = '<span style="color: #888; font-style: italic;" class="amharic-text">ቁጥሮች አልተጠሩም</span>';
        }
    }
    
    updatePlayersList() {
        const container = document.getElementById('playerManagement');
        container.innerHTML = '';
        
        this.gameState.players.forEach(player => {
            const playerEl = document.createElement('div');
            playerEl.style.cssText = `
                padding: 8px;
                margin-bottom: 5px;
                background: rgba(255,255,255,0.1);
                border-radius: 5px;
                border-left: 3px solid ${player.payment ? '#28a745' : '#dc3545'};
                font-size: 12px;
            `;
            
            playerEl.innerHTML = `
                <div style="display: flex; justify-content: space-between;">
                    <div style="font-weight: bold; color: #ffd700;">${player.name}</div>
                    <div>${player.payment || 0} ብር</div>
                </div>
                <div style="display: flex; justify-content: space-between; margin-top: 3px; font-size: 11px; color: #ccc;">
                    <div>${player.phone || 'አልተመዘገበም'}</div>
                    <div>ቦርድ: ${player.boardNumber || '-'}</div>
                </div>
            `;
            
            container.appendChild(playerEl);
        });
        
        if (this.gameState.players.length === 0) {
            container.innerHTML = '<div style="text-align: center; color: #888; padding: 20px;" class="amharic-text">ተጫዋቾች አልመጡም</div>';
        }
    }
    
    updateWinnerClaims() {
        const container = document.getElementById('winnerClaims');
        container.innerHTML = '';
        
        this.gameState.pendingClaims.forEach((claim, index) => {
            const claimEl = document.createElement('div');
            claimEl.style.cssText = `
                padding: 10px;
                margin-bottom: 8px;
                background: rgba(255,215,0,0.1);
                border-radius: 5px;
                border: 1px solid #ffd700;
            `;
            
            claimEl.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <div style="font-weight: bold; color: #ffd700;">${claim.playerName}</div>
                        <div style="font-size: 11px; color: #ccc;">ውርርድ: ${claim.stake} ብር | ንድፍ: ${claim.pattern}</div>
                    </div>
                    <div style="display: flex; gap: 5px;">
                        <button onclick="window.bingoAdmin.approveClaim('${claim.playerId}', ${index})" 
                                style="padding: 5px 10px; background: #28a745; border: none; border-radius: 3px; color: white; font-size: 11px; cursor: pointer;">
                            አጽድቅ
                        </button>
                        <button onclick="window.bingoAdmin.rejectClaim('${claim.playerId}', ${index})" 
                                style="padding: 5px 10px; background: #dc3545; border: none; border-radius: 3px; color: white; font-size: 11px; cursor: pointer;">
                            ውደቅ
                        </button>
                    </div>
                </div>
            `;
            
            container.appendChild(claimEl);
        });
        
        if (this.gameState.pendingClaims.length === 0) {
            container.innerHTML = '<div style="text-align: center; color: #888; padding: 20px;" class="amharic-text">የማሸነፍ ጥያቄዎች የሉም</div>';
        }
    }
    
    // Admin actions
    startGame() {
        if (!this.gameState.gameActive) {
            this.sendMessage({
                type: 'start_game',
                adminId: this.adminId
            });
            this.showNotification('ጨዋታ ጀመረ!');
        }
    }
    
    pauseGame() {
        if (this.gameState.gameActive) {
            this.sendMessage({
                type: 'pause_game',
                adminId: this.adminId
            });
            this.showNotification('ጨዋታ ተወግዷል');
            
            // Stop auto call if active
            this.stopAutoCall();
        }
    }
    
    callNumber() {
        this.sendMessage({
            type: 'call_number',
            adminId: this.adminId
        });
    }
    
    autoCallToggle() {
        if (this.gameState.autoCall) {
            this.stopAutoCall();
            this.showNotification('ራስ-ሰር ጥሪ ተወግዷል');
        } else {
            this.startAutoCall();
            this.showNotification('ራስ-ሰር ጥሪ ጀመረ (7 ሰከንድ)');
        }
    }
    
    startAutoCall() {
        this.gameState.autoCall = true;
        this.autoCallInterval = setInterval(() => {
            if (this.gameState.gameActive) {
                this.callNumber();
            }
        }, 7000);
    }
    
    stopAutoCall() {
        this.gameState.autoCall = false;
        if (this.autoCallInterval) {
            clearInterval(this.autoCallInterval);
            this.autoCallInterval = null;
        }
    }
    
    resetGame() {
        if (confirm('ጨዋታውን እንደገና ለመጀመር እርግጠኛ ነዎት?')) {
            this.sendMessage({
                type: 'reset_game',
                adminId: this.adminId
            });
            this.showNotification('ጨዋታ እንደገና ተጀምሯል');
            
            // Stop auto call
            this.stopAutoCall();
        }
    }
    
    approveClaim(playerId, claimIndex) {
        this.sendMessage({
            type: 'approve_winner',
            adminId: this.adminId,
            playerId: playerId,
            claimIndex: claimIndex
        });
        
        this.showNotification('የማሸነፍ ጥያቄ ተፀድቋል');
        
        // Remove from pending claims
        this.gameState.pendingClaims.splice(claimIndex, 1);
        this.updateWinnerClaims();
    }
    
    rejectClaim(playerId, claimIndex) {
        this.sendMessage({
            type: 'reject_winner',
            adminId: this.adminId,
            playerId: playerId
        });
        
        this.showNotification('የማሸነፍ ጥያቄ ተወግዷል');
        
        // Remove from pending claims
        this.gameState.pendingClaims.splice(claimIndex, 1);
        this.updateWinnerClaims();
    }
    
    generateReport() {
        // Generate financial report
        const revenue = this.gameState.players.reduce((sum, player) => sum + (player.payment || 0), 0);
        const payouts = this.gameState.totalPayouts || 0;
        const serviceFee = revenue * 0.03;
        const netProfit = revenue - payouts - serviceFee;
        
        const report = `
የፋይናንስ ሪፖርት
====================
ጠቅላላ ገቢ: ${revenue.toLocaleString()} ብር
ጠቅላላ ሽልማት: ${payouts.toLocaleString()} ብር
የአገልግሎት ክፍያ (3%): ${serviceFee.toLocaleString()} ብር
የተጠራቀመ: ${netProfit.toLocaleString()} ብር
ተጫዋቾች: ${this.gameState.players.length}
        `;
        
        // Show report in notification
        this.showNotification(report);
        
        // Also send to server for storage
        this.sendMessage({
            type: 'save_report',
            adminId: this.adminId,
            report: {
                revenue: revenue,
                payouts: payouts,
                serviceFee: serviceFee,
                netProfit: netProfit,
                playerCount: this.gameState.players.length,
                timestamp: new Date().toISOString()
            }
        });
    }
    
    showFinancialReport() {
        const revenue = this.gameState.players.reduce((sum, player) => sum + (player.payment || 0), 0);
        const payouts = this.gameState.totalPayouts || 0;
        const serviceFee = revenue * 0.03;
        const netProfit = revenue - payouts - serviceFee;
        
        document.getElementById('totalRevenueReport').value = `${revenue.toLocaleString()} ብር`;
        document.getElementById('totalPayouts').value = `${payouts.toLocaleString()} ብር`;
        document.getElementById('serviceFee').value = `${serviceFee.toLocaleString()} ብር`;
        document.getElementById('netProfit').value = `${netProfit.toLocaleString()} ብር`;
        
        this.showPage(1);
    }
    
    processPayouts() {
        // Process all pending payouts
        this.sendMessage({
            type: 'process_payouts',
            adminId: this.adminId
        });
        
        this.showNotification('ሁሉም ሽልማቶች እየተከፈሉ ነው...');
    }
    
    exportReport() {
        // Create and download report as CSV
        const data = [
            ['ተ.ቁ', 'ስም', 'ስልክ', 'ክፍያ', 'ውርርድ', 'ቦርድ', 'ሁኔታ'],
            ...this.gameState.players.map((player, index) => [
                index + 1,
                player.name,
                player.phone || '',
                player.payment || 0,
                player.stake || 0,
                player.boardNumber || '',
                player.payment ? 'ክፍያ ተከፍሏል' : 'ክፍያ አልተከፈለም'
            ])
        ];
        
        const csv = data.map(row => row.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bingo_report_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        
        this.showNotification('ሪፖርት ተወርዷል');
    }
    
    logout() {
        if (confirm('ከአስተዳዳሪ ፓነል መውጣት ይፈልጋሉ?')) {
            // Stop auto call
            this.stopAutoCall();
            
            // Disconnect WebSocket
            if (this.ws) {
                this.ws.close();
            }
            
            // Redirect to player page
            window.location.href = 'index.html';
        }
    }
    
    showPage(pageNum) {
        document.querySelectorAll('.page-container').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(`page${pageNum}`).classList.add('active');
    }
    
    showNotification(message) {
        const notificationEl = document.getElementById('notification');
        const textEl = document.getElementById('notificationText');
        
        textEl.textContent = message;
        notificationEl.style.display = 'block';
        
        // Auto hide after 5 seconds
        setTimeout(() => {
            notificationEl.style.display = 'none';
        }, 5000);
    }
    
    hideNotification() {
        document.getElementById('notification').style.display = 'none';
    }
    
    setupEventListeners() {
        // Auto-call toggle
        const autoCallBtn = document.querySelector('[onclick="autoCallToggle()"]');
        if (autoCallBtn) {
            autoCallBtn.textContent = 'ራስ-ሰር ጥሪ ጀምር';
        }
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.bingoAdmin = new BingoAdmin();
});

// Utility functions for admin frontend
function showPage(pageNum) {
    if (window.bingoAdmin) {
        window.bingoAdmin.showPage(pageNum);
    }
}

function startGame() {
    if (window.bingoAdmin) window.bingoAdmin.startGame();
}

function pauseGame() {
    if (window.bingoAdmin) window.bingoAdmin.pauseGame();
}

function callNumber() {
    if (window.bingoAdmin) window.bingoAdmin.callNumber();
}

function autoCallToggle() {
    if (window.bingoAdmin) window.bingoAdmin.autoCallToggle();
}

function resetGame() {
    if (window.bingoAdmin) window.bingoAdmin.resetGame();
}

function generateReport() {
    if (window.bingoAdmin) window.bingoAdmin.generateReport();
}

function showFinancialReport() {
    if (window.bingoAdmin) window.bingoAdmin.showFinancialReport();
}

function processPayouts() {
    if (window.bingoAdmin) window.bingoAdmin.processPayouts();
}

function exportReport() {
    if (window.bingoAdmin) window.bingoAdmin.exportReport();
}

function refreshReport() {
    if (window.bingoAdmin) {
        window.bingoAdmin.showFinancialReport();
    }
}

function logout() {
    if (window.bingoAdmin) window.bingoAdmin.logout();
}

function hideNotification() {
    document.getElementById('notification').style.display = 'none';
}