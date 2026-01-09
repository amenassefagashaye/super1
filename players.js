// WebSocket connection for player
class BingoPlayer {
    constructor() {
        this.ws = null;
        this.playerId = null;
        this.gameCode = null;
        this.playerName = null;
        this.boardData = null;
        this.gameState = {
            isConnected: false,
            gameActive: false,
            calledNumbers: [],
            currentNumber: null,
            players: [],
            winner: null,
            boardType: null,
            markedNumbers: new Set()
        };
        
        this.init();
    }
    
    init() {
        // Generate player ID
        this.playerId = 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        // Get game code from URL or input
        const urlParams = new URLSearchParams(window.location.search);
        this.gameCode = urlParams.get('game') || 'BINGO123';
        
        // Update game code display
        document.getElementById('gameCodeDisplay').textContent = `የጨዋታ ኮድ: ${this.gameCode}`;
        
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
            console.log('Connected to game server');
            this.gameState.isConnected = true;
            this.updateConnectionStatus(true);
            
            // Send player registration
            this.sendMessage({
                type: 'register',
                role: 'player',
                playerId: this.playerId,
                gameCode: this.gameCode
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
            case 'welcome':
                this.handleWelcome(message);
                break;
            case 'game_state':
                this.handleGameState(message);
                break;
            case 'number_called':
                this.handleNumberCalled(message);
                break;
            case 'player_joined':
                this.handlePlayerJoined(message);
                break;
            case 'player_left':
                this.handlePlayerLeft(message);
                break;
            case 'winner_declared':
                this.handleWinnerDeclared(message);
                break;
            case 'board_assigned':
                this.handleBoardAssigned(message);
                break;
            case 'payment_confirmed':
                this.handlePaymentConfirmed(message);
                break;
            case 'error':
                this.showNotification(message.message);
                break;
        }
    }
    
    handleWelcome(message) {
        console.log('Welcome message:', message);
        this.playerName = message.playerName;
        this.updatePlayerStatus();
    }
    
    handleGameState(message) {
        this.gameState.gameActive = message.gameActive;
        this.gameState.calledNumbers = message.calledNumbers || [];
        this.gameState.currentNumber = message.currentNumber;
        this.gameState.players = message.players || [];
        this.gameState.winner = message.winner;
        
        this.updateGameDisplay();
        this.updatePlayersOnline();
    }
    
    handleNumberCalled(message) {
        const number = message.number;
        this.gameState.calledNumbers.push(number);
        this.gameState.currentNumber = number;
        
        // Play sound
        this.playCallSound();
        
        // Update display
        this.updateCalledNumbers();
        
        // Check if number is on our board
        if (this.boardData && this.boardData.numbers.includes(number)) {
            this.markNumber(number);
        }
    }
    
    handlePlayerJoined(message) {
        this.gameState.players.push(message.player);
        this.updatePlayersOnline();
    }
    
    handlePlayerLeft(message) {
        this.gameState.players = this.gameState.players.filter(p => p.id !== message.playerId);
        this.updatePlayersOnline();
    }
    
    handleWinnerDeclared(message) {
        if (message.playerId === this.playerId) {
            // Show winner notification for this player
            this.showWinnerNotification(message);
        } else {
            // Show notification that someone else won
            this.showNotification(`${message.playerName} አሸንፏል!`);
        }
    }
    
    handleBoardAssigned(message) {
        this.boardData = message.board;
        this.gameState.boardType = message.boardType;
        
        // Generate board UI
        this.generateBoard();
        
        // Show game board page
        this.showPage(3);
    }
    
    handlePaymentConfirmed(message) {
        this.showNotification('ክፍያዎ ተረጋግጧል! ጨዋታው አሁን ሊጀምር ይችላል።');
        
        // Request board assignment
        this.sendMessage({
            type: 'request_board',
            playerId: this.playerId,
            boardType: this.gameState.boardType,
            stake: this.gameState.stake
        });
    }
    
    updateConnectionStatus(connected) {
        const statusEl = document.getElementById('connectionStatus');
        if (connected) {
            statusEl.classList.add('connected');
        } else {
            statusEl.classList.remove('connected');
        }
    }
    
    updatePlayerStatus() {
        const statusEl = document.getElementById('playerStatus');
        if (this.playerName) {
            statusEl.textContent = this.playerName;
        }
    }
    
    updatePlayersOnline() {
        const onlineEl = document.getElementById('playersOnline');
        onlineEl.textContent = `👥 ${this.gameState.players.length}`;
    }
    
    updateGameDisplay() {
        // Update called numbers display
        this.updateCalledNumbers();
        
        // Update game header
        const headerEl = document.getElementById('gameHeader');
        if (this.gameState.gameActive) {
            headerEl.textContent = 'ጨዋታ በመካሄድ ላይ...';
        } else {
            headerEl.textContent = 'ጨዋታ በሚጀምርበት የሚጠበቅ';
        }
    }
    
    updateCalledNumbers() {
        const barEl = document.getElementById('calledNumbersBar');
        barEl.innerHTML = '';
        
        // Show last 8 called numbers
        const recentNumbers = this.gameState.calledNumbers.slice(-8);
        recentNumbers.forEach(num => {
            const span = document.createElement('span');
            span.className = 'called-number amharic-text';
            span.textContent = num;
            barEl.appendChild(span);
        });
        
        if (recentNumbers.length === 0) {
            barEl.innerHTML = '<span style="color: #888; font-style: italic;" class="amharic-text">ቁጥሮች ይጠራሉ...</span>';
        }
    }
    
    generateBoard() {
        if (!this.boardData) return;
        
        const boardEl = document.getElementById('gameBoard');
        boardEl.innerHTML = '';
        
        // Generate board based on type
        if (this.gameState.boardType === '75ball') {
            this.generate75BallBoard(boardEl);
        } else if (this.gameState.boardType === '90ball') {
            this.generate90BallBoard(boardEl);
        }
        // Add other board types...
    }
    
    generate75BallBoard(container) {
        const wrapper = document.createElement('div');
        wrapper.className = 'board-75-wrapper';
        
        // BINGO labels
        const labels = document.createElement('div');
        labels.className = 'bingo-labels';
        'BINGO'.split('').forEach(letter => {
            const label = document.createElement('div');
            label.className = 'bingo-label';
            label.textContent = letter;
            labels.appendChild(label);
        });
        wrapper.appendChild(labels);
        
        // Board grid
        const grid = document.createElement('div');
        grid.className = 'board-75';
        
        // Create 5x5 grid
        for (let i = 0; i < 25; i++) {
            const cell = document.createElement('button');
            cell.className = 'board-cell';
            
            if (i === 12) { // Center cell
                cell.textContent = '★';
                cell.classList.add('center-cell');
                cell.dataset.number = 'FREE';
            } else {
                const num = this.boardData.numbers[i] || '';
                cell.textContent = num;
                cell.dataset.number = num;
                
                // Check if number has been called
                if (this.gameState.calledNumbers.includes(num)) {
                    cell.classList.add('marked');
                    this.gameState.markedNumbers.add(num);
                }
                
                cell.onclick = () => this.toggleMark(cell, num);
            }
            
            grid.appendChild(cell);
        }
        
        wrapper.appendChild(grid);
        container.appendChild(wrapper);
    }
    
    generate90BallBoard(container) {
        // Implementation for 90-ball board
        // Similar structure to 75-ball but with 9x3 grid
    }
    
    toggleMark(cell, number) {
        if (!this.gameState.gameActive) return;
        
        if (cell.classList.contains('marked')) {
            cell.classList.remove('marked');
            this.gameState.markedNumbers.delete(number);
        } else {
            cell.classList.add('marked');
            this.gameState.markedNumbers.add(number);
            
            // Check for win
            this.checkWin();
        }
    }
    
    markNumber(number) {
        const cell = document.querySelector(`[data-number="${number}"]`);
        if (cell && !cell.classList.contains('marked')) {
            cell.classList.add('marked');
            this.gameState.markedNumbers.add(number);
            
            // Check for win
            this.checkWin();
        }
    }
    
    checkWin() {
        // Check if player has winning pattern
        // This is a simplified check - implement based on board type
        const markedCount = this.gameState.markedNumbers.size;
        
        if (this.gameState.boardType === '75ball') {
            // Check rows, columns, diagonals, full house
            // Implementation depends on board layout
        }
    }
    
    claimWin() {
        if (!this.gameState.gameActive) {
            this.showNotification('ጨዋታ አልተጀመረም።');
            return;
        }
        
        // Send win claim to server
        this.sendMessage({
            type: 'claim_win',
            playerId: this.playerId,
            playerName: this.playerName,
            pattern: 'full-house', // This should be detected based on marked cells
            markedNumbers: Array.from(this.gameState.markedNumbers)
        });
        
        this.showNotification('የማሸነፍ ጥያቄዎ ተልኳል። በአስተዳዳሪ ይፀድቃል።');
    }
    
    playCallSound() {
        const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-bell-notification-933.mp3');
        audio.play().catch(() => {});
    }
    
    playWinSound() {
        const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-winning-chimes-2015.mp3');
        audio.play().catch(() => {});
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
    
    showWinnerNotification(message) {
        const notificationEl = document.getElementById('winnerNotification');
        const nameEl = document.getElementById('winnerName');
        const patternEl = document.getElementById('winPattern');
        const amountEl = document.getElementById('displayWinAmount');
        
        nameEl.textContent = message.playerName;
        patternEl.textContent = message.pattern;
        amountEl.textContent = `${message.amount} ብር`;
        
        notificationEl.style.display = 'block';
        this.playWinSound();
    }
    
    hideWinnerNotification() {
        document.getElementById('winnerNotification').style.display = 'none';
    }
    
    setupEventListeners() {
        // Join game button
        document.querySelector('.start-btn-circle').onclick = () => this.joinGame();
        
        // Board selection
        document.getElementById('nextBtn').onclick = () => {
            const selected = document.querySelector('.board-type-card.selected');
            if (selected) {
                const boardType = selected.dataset.type;
                this.gameState.boardType = boardType;
                this.showPage(2);
                
                // Pre-fill player name
                const playerName = document.getElementById('playerName').value;
                document.getElementById('regPlayerName').value = playerName;
                this.playerName = playerName;
                this.updatePlayerStatus();
            } else {
                this.showNotification('እባክዎ የቦርድ ዓይነት ይምረጡ');
            }
        };
        
        // Confirm registration
        document.getElementById('confirmBtn').onclick = () => this.confirmRegistration();
        
        // Claim win button
        document.getElementById('claimBtn').onclick = () => this.claimWin();
    }
    
    joinGame() {
        const playerName = document.getElementById('playerName').value;
        const gameCode = document.getElementById('gameCode').value;
        
        if (!playerName.trim()) {
            this.showNotification('እባክዎ ስምዎን ያስገቡ');
            return;
        }
        
        this.playerName = playerName;
        this.gameCode = gameCode;
        
        // Update displays
        document.getElementById('gameCodeDisplay').textContent = `የጨዋታ ኮድ: ${gameCode}`;
        this.updatePlayerStatus();
        
        // Send join request
        this.sendMessage({
            type: 'join_game',
            playerId: this.playerId,
            playerName: playerName,
            gameCode: gameCode
        });
        
        this.showPage(1);
    }
    
    confirmRegistration() {
        const phone = document.getElementById('playerPhone').value;
        const payment = document.getElementById('paymentAmount').value;
        const stake = document.getElementById('playerStake').value;
        const boardNumber = document.getElementById('boardSelect').value;
        
        if (!phone || !payment || !stake || !boardNumber) {
            this.showNotification('እባክዎ ሁሉንም መረጃዎች ያስገቡ');
            return;
        }
        
        this.gameState.stake = parseInt(stake);
        
        // Send payment request
        this.sendMessage({
            type: 'process_payment',
            playerId: this.playerId,
            playerName: this.playerName,
            phone: phone,
            amount: parseInt(payment),
            stake: parseInt(stake),
            boardNumber: boardNumber,
            boardType: this.gameState.boardType
        });
        
        this.showNotification('ክፍያው እየተረጋገጠ ነው...');
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.bingoPlayer = new BingoPlayer();
    
    // Setup board selection
    setupBoardSelection();
    setupStakeOptions();
    setupBoardNumbers();
});

function setupBoardSelection() {
    const boardTypes = [
        { id: '75ball', name: '75-ቢንጎ', icon: '🎯', desc: '5×5 ከBINGO' },
        { id: '90ball', name: '90-ቢንጎ', icon: '🇬🇧', desc: '9×3 ፈጣን' },
        { id: '30ball', name: '30-ቢንጎ', icon: '⚡', desc: '3×3 ፍጥነት' },
        { id: '50ball', name: '50-ቢንጎ', icon: '🎲', desc: '5×5 ከBINGO' },
        { id: 'pattern', name: 'ንድፍ ቢንጎ', icon: '✨', desc: 'ተጠቀም ንድፍ' },
        { id: 'coverall', name: 'ሙሉ ቤት', icon: '🏆', desc: 'ሁሉንም ምልክት ያድርጉ' }
    ];
    
    const grid = document.getElementById('boardTypeGrid');
    grid.innerHTML = '';
    
    boardTypes.forEach(type => {
        const card = document.createElement('div');
        card.className = 'board-type-card';
        card.dataset.type = type.id;
        card.innerHTML = `
            <div class="board-type-icon">${type.icon}</div>
            <div class="board-type-title amharic-text">${type.name}</div>
            <div class="board-type-desc amharic-text">${type.desc}</div>
        `;
        card.onclick = () => {
            document.querySelectorAll('.board-type-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
        };
        grid.appendChild(card);
    });
}

function setupStakeOptions() {
    const select = document.getElementById('playerStake');
    const stakes = [25, 50, 100, 200, 500, 1000, 2000, 5000];
    stakes.forEach(stake => {
        const option = document.createElement('option');
        option.value = stake;
        option.textContent = `${stake} ብር`;
        select.appendChild(option);
    });
}

function setupBoardNumbers() {
    const select = document.getElementById('boardSelect');
    for (let i = 1; i <= 100; i++) {
        const option = document.createElement('option');
        option.value = i;
        option.textContent = `ቦርድ ${i}`;
        select.appendChild(option);
    }
}

// Utility functions for frontend
function showPage(pageNum) {
    if (window.bingoPlayer) {
        window.bingoPlayer.showPage(pageNum);
    } else {
        document.querySelectorAll('.page-container').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(`page${pageNum}`).classList.add('active');
    }
}

function showPlayersList() {
    const modal = document.getElementById('playersModal');
    const list = document.getElementById('playersList');
    
    if (window.bingoPlayer && window.bingoPlayer.gameState.players) {
        list.innerHTML = '';
        window.bingoPlayer.gameState.players.forEach((player, index) => {
            const row = document.createElement('tr');
            row.className = 'member-row';
            row.innerHTML = `
                <td>${index + 1}</td>
                <td class="member-name">${player.name}</td>
                <td>${player.stake || 0} ብር</td>
                <td>${player.boardType || '-'}</td>
            `;
            list.appendChild(row);
        });
    }
    
    modal.style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function showPotentialWin() {
    const modal = document.getElementById('potentialWinModal');
    const tbody = document.getElementById('winningTableBody');
    
    tbody.innerHTML = '';
    const stakes = [25, 50, 100, 200, 500, 1000, 2000, 5000];
    
    stakes.forEach(stake => {
        const winAmount = calculatePotentialWin(stake);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="amharic-text">${stake} ብር</td>
            <td class="win-amount">${winAmount.toLocaleString()} ብር</td>
        `;
        tbody.appendChild(row);
    });
    
    modal.style.display = 'block';
}

function calculatePotentialWin(stake) {
    const validMembers = 90;
    const potential = (0.8 * validMembers * stake * 0.97);
    return Math.floor(potential);
}

function updatePotentialWin() {
    const stakeSelect = document.getElementById('playerStake');
    if (stakeSelect) {
        const stake = parseInt(stakeSelect.value) || 25;
        const winAmount = calculatePotentialWin(stake);
        
        // Update display if element exists
        const displayEl = document.getElementById('currentWinDisplay');
        if (displayEl) {
            displayEl.textContent = winAmount.toLocaleString();
        }
    }
}

function processPayment() {
    const select = document.getElementById('paymentAmount');
    if (select) {
        const amount = parseInt(select.value);
        if (amount) {
            select.style.background = '#28a745';
            select.style.color = 'white';
            
            // Generate QR code for payment
            generateQRCode(amount);
        }
    }
}

function generateQRCode(amount) {
    const container = document.getElementById('qrCodeContainer');
    if (!container) return;
    
    // Simple QR code generation using API
    const phoneNumber = '0918203416';
    const message = `Bingo Payment: ${amount} Birr`;
    
    container.innerHTML = `
        <div style="text-align: center;">
            <div style="background: white; padding: 10px; display: inline-block; border-radius: 10px;">
                <div style="font-size: 14px; color: #000; margin-bottom: 5px;">Scan to Pay ${amount} Birr</div>
                <div style="width: 150px; height: 150px; background: #f0f0f0; display: flex; align-items: center; justify-content: center; margin: 0 auto;">
                    <div style="font-size: 12px; color: #666; text-align: center;">
                        QR Code<br>Placeholder<br>0918203416
                    </div>
                </div>
                <div style="font-size: 12px; color: #000; margin-top: 5px;">Send to: 0918203416</div>
            </div>
        </div>
    `;
}

function requestWithdrawal() {
    const account = document.getElementById('withdrawAccount').value;
    const amount = document.getElementById('withdrawAmount').value;
    
    if (!account) {
        showNotification('የአካውንት ቁጥር ያስገቡ');
        return;
    }
    
    if (window.bingoPlayer) {
        window.bingoPlayer.sendMessage({
            type: 'request_withdrawal',
            playerId: window.bingoPlayer.playerId,
            account: account,
            amount: parseInt(amount.replace(/,/g, ''))
        });
        
        showNotification('የማውጣት ጥያቄዎ ተልኳል። በ24 ሰዓት ውስጥ ይከናወናል።');
    }
}

function showNotification(message) {
    if (window.bingoPlayer) {
        window.bingoPlayer.showNotification(message);
    } else {
        const notificationEl = document.getElementById('notification');
        const textEl = document.getElementById('notificationText');
        
        textEl.textContent = message;
        notificationEl.style.display = 'block';
        
        setTimeout(() => {
            notificationEl.style.display = 'none';
        }, 5000);
    }
}

function hideNotification() {
    document.getElementById('notification').style.display = 'none';
}