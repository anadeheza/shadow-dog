window.addEventListener('load', function() {
    const canvas = document.getElementById('canvas1');
    const ctx = canvas.getContext('2d');

    // Resolución interna fija (16:9)
    const GAME_WIDTH = 800;
    const GAME_HEIGHT = 450;
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;

    // Escalar canvas al máximo 16:9 que entre en la ventana
    function resizeCanvas() {
        const scaleX = window.innerWidth  / GAME_WIDTH;
        const scaleY = window.innerHeight / GAME_HEIGHT;
        const scale  = Math.min(scaleX, scaleY);
        canvas.style.width  = (GAME_WIDTH  * scale) + 'px';
        canvas.style.height = (GAME_HEIGHT * scale) + 'px';
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let enemies = [];
    let gameOver = false;
    let gameStarted = false;

    const SPRITE_WIDTH = 575;
    const SPRITE_HEIGHT = 523;
    const animationStates = [
        { name: 'rest',   frames: 7  },  
        { name: 'fly',    frames: 7  },  
        { name: 'fall',   frames: 7  },  
        { name: 'run',    frames: 9  },  
        { name: 'dizzy',  frames: 11 },  
        { name: 'sit',    frames: 5  },  
        { name: 'roll',   frames: 7  },  
        { name: 'bite',   frames: 7  },  
        { name: 'ko',     frames: 12 },  
        { name: 'getHit', frames: 4  },  
    ];

    const spriteAnimations = {};
    animationStates.forEach((state, index) => {
        spriteAnimations[state.name] = { row: index, frames: state.frames };
    });
 

    //movimientos por teclas (flechas) en teclado
    class InputHandler {
        constructor() {
            this.keys = [];
            window.addEventListener('keydown', e => {
                if(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)
                        && !this.keys.includes(e.key)) {
                        this.keys.push(e.key);
                }
            });
            window.addEventListener('keyup', e => {
                if(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                    this.keys.splice(this.keys.indexOf(e.key), 1);
                }
            });
        }
    }

    //reacciones del personaje
    class Player {
        constructor(gameWidth, gameHeight){
            this.gameWidth = gameWidth;
            this.gameHeight = gameHeight;
            this.width = 200;
            this.height = 200;
            this.x = 0;
            this.y = this.gameHeight - this.height;
            this.image = document.getElementById('playerImage');
            this.frameX = 0;
            this.frameY = 0;
            this.speed = 0;
            this.vy = 0;
            this.weight = 1;

            this.currentAnimation = 'run';
            this.gameFrame = 0 
            this.staggerFrame = 5 

            this.dying = false 
            this.dyingFrame = 0
            this.dyingTimer = 0 
            this.dyingInterval = 80

            this.isHit = false
        }

        draw(context){
            const anim = spriteAnimations[this.currentAnimation]
            let displayFrame 

            if(this.dying) {
                displayFrame = Math.min(this.dyingFrame, anim.frames - 1)
            } else {
                displayFrame = Math.floor(this.gameFrame / this.staggerFrame) % anim.frames
            }

            const sx = displayFrame * SPRITE_WIDTH
            const sy = anim.row * SPRITE_HEIGHT

            context.drawImage(
                this.image, 
                sx, sy, 
                SPRITE_WIDTH, SPRITE_HEIGHT,
                this.x, this.y, 
                this.width, this.height
            );
        }

        update(input, deltaTime){
            
            if(this.dying) {
                this.dyingTimer += deltaTime
                if(this.dyingTimer > this.dyingInterval) {
                    this.dyingTimer = 0
                    this.dyingFrame++
                }
                return 
            }
            if(this.isHit) return
            this.gameFrame++

            const right = input.keys.includes('ArrowRight')
            const left = input.keys.includes('ArrowLeft')
            const up = input.keys.includes('ArrowUp')

            // Saltar: up en el suelo
            if(up && this.onGround()) {
                this.vy = -27
                this.currentAnimation = 'fly'
            }

            // Velocidad horizontal
            if(right) {
                this.speed = 5
            } else if(left) {
                this.speed = -5
            } else {
                this.speed = 0
            }

            //mov horizontal
            this.x += this.speed;
            if(this.x < 0) this.x = 0;
            else if(this.x > this.gameWidth - this.width) this.x = this.gameWidth - this.width;

            //mov vertical
            this.y += this.vy;
            if(!this.onGround()) {
                this.vy += this.weight;
                if(right) {
                    this.currentAnimation = 'roll'
                } else if(this.vy < 0) {
                    this.currentAnimation = 'fly'
                } else {
                    this.currentAnimation = 'fall'
                }
            } else {
                this.vy = 0;
                this.currentAnimation = 'run'
            }
            if (this.y > this.gameHeight - this.height) this.y = this.gameHeight - this.height;
        }
        onGround(){
            return this.y >= this.gameHeight - this.height;
        }

        getColissionBox() {
            const margin = 30
            return {
                x: this.x + margin,
                y: this.y + margin,
                w: this.width - margin * 2,
                h: this.height - margin * 2
            }
        }

        getHit() {
            this.isHit = true
            this.gameFrame = 0
            this.currentAnimation = 'getHit'
            const hitDuration = spriteAnimations['getHit'].frames * this.staggerFrame * (1000 / 60)
            setTimeout(() => {
                this.isHit = false
                if(!this.dying && !gameOver) this.currentAnimation = 'run'
            }, hitDuration)
        }

        die() {
            this.dying = true
            this.gameFrame = 0
            this.dyingTimer = 0
            this.currentAnimation = 'ko'
        }
    }

    class Background {
        constructor(gameWidth, gameHeight) {
            this.gameWidth = gameWidth;
            this.gameHeight = gameHeight;
            this.image = document.getElementById('backgroundImage');
            this.x = 0;
            this.y = 0;
            this.width = 2400;
            this.height = this.gameHeight;
            this.speed = 10;
        }

        draw(context) {
            const x1 = Math.floor(this.x);
            context.drawImage(this.image, x1, this.y, this.width, this.height);
            context.drawImage(this.image, x1 + this.width, this.y, this.width, this.height);
        }
        
        update(deltaTime){
            const move = this.speed * (deltaTime / (1000 / 60));
            this.x -= move;
            if (this.x < 0 - this.width) this.x = 0;
        }
    }

    class Enemy {
        constructor(gameWidth, gameHeight){
            this.gameWidth = gameWidth;
            this.gameHeight = gameHeight;
            this.width = 160;
            this.height = 125;
            this.image = document.getElementById('enemyImage');
            this.x = this.gameWidth;
            this.y = this.gameHeight - this.height;
            this.frameX = 0;
            this.speed = 8;
            this.markedForDeletion = false 
        }

        draw(context) {
            context.drawImage(this.image, 
                this.frameX * this.width, 0, 
                this.width, this.height, 
                this.x, this.y, 
                this.width, this.height
            );
        }

        update(deltaTime){
            const move = this.speed * (deltaTime / (1000 / 60));
            this.x -= move;
            if (this.x < 0 - this.width) this.markedForDeletion = true;
        }

        getColissionBox() {
            const margin = 20 
            return {
                x: this.x + margin,
                y: this.y + margin,
                w: this.width - margin * 2,
                h: this.height - margin * 2
            }
        }
    }

    function checkCollision(a, b) {
        return (
            a.x < b.x + b.w &&
            a.x + a.w > b.x &&
            a.y < b.y + b.h &&
            a.y + a.h > b.y
        )
    }

    class Lives {
        constructor(total = 5) {
            this.total = total
            this.current = total
            this.invincibleTimer = 0
            this.invincibleDuration = 2000 //ms de que no te pueden matar luego de ser dañado, evitas 1 enemigo
        }

        isInvincible() {
            return this.invincibleTimer > 0
        }

        takeDamage() {
            if(this.isInvincible()) return false 
            this.current--
            this.invincibleTimer = this.invincibleDuration
            return true 
        }

        update(deltaTime) {
            if(this.invincibleTimer > 0) this.invincibleTimer -= deltaTime
        }

        draw(context) {
            context.save()
            context.font = '20px Arial'
            context.fillStyle = 'white'
            context.shadowColor = 'black' 
            context.shadowBlur = 6

            let display = ''
            for(let i = 0; i < this.total; i++) {
                display += i < this.current ? '❤︎ ' : '♡゙ '
            }
            context.fillText(display, 30, 40)
            context.restore()
        }
    }

    function drawStartScreen(context) {
        // Background overlay
        context.save()
        context.fillStyle = 'rgba(0, 0, 0, 0.55)'
        context.fillRect(0, 0, canvas.width, canvas.height)

        context.textAlign = 'center'
        context.shadowColor = 'black'
        context.shadowBlur = 12

        context.font = 'bold 65px "Press Start 2P"'
        context.fillStyle = '#f9e290'
        context.fillText('SHADOW DOG', canvas.width / 2, canvas.height / 2 - 40)

        context.font = '13px "Press Start 2P"'
        context.fillStyle = 'white'
        context.fillText('Avoid the enemies and survive for as long as you can!', canvas.width / 2, canvas.height / 2)

        context.font = '13px "Press Start 2P"'
        context.fillStyle = '#aaaaaa'
        context.fillText('(use the arrow keys to run and jump)', canvas.width / 2, canvas.height / 2 + 30)

        const bw = 180, bh = 52
        const bx = canvas.width / 2 - bw / 2
        const by = canvas.height / 2 + 50

        context.shadowBlur = 0
        context.fillStyle = '#f9e085'
        context.beginPath()
        context.roundRect(bx, by, bw, bh, 10)
        context.fill()

        context.font = 'bold 22px "Press Start 2P"'
        context.fillStyle = '#1a1a1a'
        context.shadowBlur = 0
        context.fillText('PLAY', canvas.width / 2, by + 38)

        context.restore()

        drawStartScreen.buttonBounds = { x: bx, y: by, w: bw, h: bh }
    }

    function drawGameOver(context) {
        context.save()
        context.fillStyle = 'rgba(0, 0, 0, 0.6)'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.textAlign = 'center'
        context.shadowColor = 'black'
        context.shadowBlur = 10

        context.font = 'bold 65px "Press Start 2P"'
        context.fillStyle = '#f93838ec'
        context.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20)

        context.font = '15px "Press Start 2P"'
        context.fillStyle = '#aaaaaa'
        context.fillText('you lost :(', canvas.width / 2, canvas.height / 2 + 10)
        
        context.font = '20px "Press Start 2P"'
        context.fillStyle = 'white'
        context.fillText('Press R to restart', canvas.width / 2, canvas.height / 2 + 60)
        
        context.restore()
    }

    let enemyTimer = 0;
    let enemyInterval = 1000;

    function handleEnemies(deltaTime) {
        if(!gameOver) {
            if(enemyTimer > enemyInterval) {
                enemies.push(new Enemy(canvas.width, canvas.height));
                enemyTimer = 0;
            } else {
                enemyTimer += deltaTime;
            }
        }

        enemies.forEach(enemy => {
            enemy.draw(ctx);
            if(!gameOver) enemy.update(deltaTime);
        });

        enemies = enemies.filter(e => !e.markedForDeletion)
    }

    const input = new InputHandler();
    const player = new Player(canvas.width, canvas.height);
    const background = new Background(canvas.width, canvas.height);
    const lives = new Lives(5)

    window.addEventListener('keydown', e => {
        if(!gameStarted && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight')) {
            gameStarted = true
        }
        if((e.key === 'r' || e.key === 'R') && gameOver) restartGame()
    })

    canvas.addEventListener('click', e => {
        if(!gameStarted) {
            const bounds = drawStartScreen.buttonBounds
            if(!bounds) return

            const rect = canvas.getBoundingClientRect()
            const scaleX = canvas.width / rect.width
            const scaleY = canvas.height / rect.height
            const cx = (e.clientX - rect.left) * scaleX
            const cy = (e.clientY - rect.top) * scaleY
            if(cx >= bounds.x && cx <= bounds.x + bounds.w &&
               cy >= bounds.y && cy <= bounds.y + bounds.h) {
                gameStarted = true
            }
        }
    })

    function restartGame() {
        gameOver = false
        enemies = []
        enemyTimer = 0 
        lives.current = lives.total 
        lives.invincibleTimer = 0
        player.x = 0
        player.y = player.gameHeight - player.height
        player.vy = 0
        player.speed = 0 
        player.dying = false
        player.isHit = false
        player.currentAnimation = 'run'
        player.gameFrame = 0
    }

    let lastTime = 0;

    function animate(timeStamp) {
        const deltaTime = Math.min(timeStamp - lastTime, 50);
        lastTime = timeStamp;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        background.draw(ctx);

        if (!gameStarted) {
            background.update(deltaTime);
            drawStartScreen(ctx);
        } else if (!gameOver) {
            background.update(deltaTime);
            lives.update(deltaTime);

            if (!player.dying) {
                const playerBox = player.getColissionBox();
                enemies.forEach(enemy => {
                    if (checkCollision(playerBox, enemy.getColissionBox())) {
                        if (lives.takeDamage()) {
                            if (lives.current <= 0) {
                                player.die();
                                const koFrames = spriteAnimations['ko'].frames;
                                setTimeout(() => { gameOver = true; }, koFrames * player.dyingInterval + 200);
                            } else {
                                player.getHit()
                            }
                        }
                    }
                });
            }

            player.draw(ctx);
            player.update(input, deltaTime);
            handleEnemies(deltaTime);
            lives.draw(ctx);
        } else {
            player.draw(ctx);
            handleEnemies(deltaTime);
            lives.draw(ctx);
            drawGameOver(ctx);
        }

        requestAnimationFrame(animate);
    }
    animate(0);
});