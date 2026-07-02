# Refreshed
from .base_handler import BaseHandler
import time
import random
import datetime
import base64

class SocialHandler(BaseHandler):
    def _capture_login_qr(self, platform_name):
        """Helper to capture screenshot for remote login"""
        try:
            # Take a screenshot of the page or login modal
            # We prefer full page or a known login container to be safe
            screenshot_bytes = self.page.screenshot(quality=50, type='jpeg')
            b64_img = base64.b64encode(screenshot_bytes).decode('utf-8')
            img_md = f"![登录二维码](data:image/jpeg;base64,{b64_img})"
            self.log(f"请使用手机APP扫描下方二维码登录 {platform_name}：\n\n{img_md}", step="Login Required", status="warning")
        except Exception as e:
            self.log(f"尝试抓取登录二维码失败: {e}")

    def run(self, data: dict):
        platform = data.get("platform", "generic")
        action = data.get("action", "publish")
        job_type = data.get("job_type", "")

        # Infer action from job_type if valid
        if job_type == "view_browser":
            action = "view_only"
        
        # Handle "View Only" Action (Triggered by Link Click)
        if action == "view_only":
             # We ignore the 'url' var here if we want to enforce a specific workflow
             # or we start from it.
             start_url = "https://creator.xiaohongshu.com/creator/home"
             self.log(f"[*] 收到浏览指令，正在打开首页: {start_url}")
             
             try:
                 self.page.goto(start_url)
                 self.page.wait_for_timeout(2000)
                 
                 # Requested Flow: Publish Note (发布笔记) -> Write Long Article (写长文) -> New Creation (新的创作)
                 
                 # 1. Click "发布笔记" (Publish Note) - usually the big button or sidebar
                 self.log("[-] 步骤1: 寻找 '发布笔记'...")
                 pub_nav = self.page.get_by_text("发布笔记").first
                 if pub_nav.is_visible():
                      pub_nav.click()
                      self.log("[+] 点击了 '发布笔记'")
                      self.page.wait_for_timeout(1000)
                 
                 # 2. Click "写长文" (Write Long Article) / "专栏"
                 self.log("[-] 步骤2: 寻找 '写长文'...")
                 long_article_btn = self.page.get_by_text("写专栏").first
                 if not long_article_btn.is_visible():
                        long_article_btn = self.page.get_by_text("写长文").first
                 
                 if long_article_btn.is_visible():
                      long_article_btn.click(force=True)
                      self.log("[+] 点击了 '写长文/专栏'")
                      self.page.wait_for_timeout(2000)
                      
                      # 3. Click "草稿箱" (Drafts)
                      self.log("[-] 步骤3: 寻找 '草稿箱'...")
                      drafts_btn = self.page.get_by_text("草稿箱").first
                      
                      if not drafts_btn.is_visible():
                           # Fallback selectors
                           drafts_btn = self.page.locator(".draft-box, .draft-btn").first
                           
                      if drafts_btn.is_visible():
                           drafts_btn.click(force=True)
                           self.log("[+] 已进入 '草稿箱'")
                      else:
                           self.log("[!] 未找到 '草稿箱' 按钮")
                 else:
                      self.log("[!] 未找到 '写长文' 入口")

                 self.log("[+] 导航结束，请人工查看。")
                 
             except Exception as e:
                 self.log(f"[!] 打开页面失败: {e}")
             return {"status": "success", "msg": "已打开浏览窗口"}

        # Normalize platform names
        if platform in ["redbook", "xiaohongshu"]:
            return self.run_redbook(data)
        elif platform in ["tiktok", "douyin"]:
            return self.run_douyin(data)
        else:
            return self.run_mock(data)

    def run_redbook(self, data):
        title = data.get("title", "")
        content = data.get("content", "")
        visibility = data.get("visibility", "self")  # 'self' = 仅自己可见, 'public' = 公开
        image_path = data.get("image_path", "/tmp/rpa_images/cover.png")
        # Use Creator Studio for better stability than consumer site
        publish_url = "https://creator.xiaohongshu.com/publish/publish"
        
        self.log(f"[小红书] 正在跳转至创作中心: {publish_url}")
        self.log(f"[小红书] 可见性设置: {'仅自己可见' if visibility == 'self' else '公开'}")
        
        try:
            self.page.goto(publish_url, timeout=60000)
            self.page.wait_for_timeout(3000)
        except Exception as e:
             return {"status": "failed", "msg": f"网络访问错误: {e}"}

        # Check Login
        self.log(f"[-] 正在检测登录状态...")
        
        wait_cycle = 0
        is_logged_in = False
        
        while True:
             try:
                 if self.page.locator("input[placeholder*='标题']").count() > 0 or \
                    self.page.locator(".title-input").count() > 0 or \
                    self.page.locator(".c-input_textarea").count() > 0 or \
                    self.page.locator(".publish-container").count() > 0 or \
                    self.page.locator("text=发布笔记").count() > 0 or \
                    self.page.locator("text=首页").count() > 0 or \
                    self.page.locator("text=退出登录").count() > 0 or \
                    self.page.locator(".avatar-container").count() > 0:
                     is_logged_in = True
                     self.log("[+] 检测到已登录！")
                     break
             except:
                 pass
             
             if wait_cycle % 15 == 0:
                 self.log(f"等待登录中... (已等待 {wait_cycle * 2}秒)")
                 self._capture_login_qr("小红书")
                 
             try:
                 time.sleep(2)
             except KeyboardInterrupt:
                 return {"status": "failed", "msg": "任务被人为中断"}
                 
             wait_cycle += 1

        # Step 1: Switch to "上传图文" tab (default is 上传视频)
        try:
            self.log("[-] 切换到 '上传图文' 标签...")
            img_text_tab = self.page.get_by_text("上传图文").first
            if img_text_tab.count() > 0 and img_text_tab.is_visible():
                img_text_tab.click()
                self.log("[+] 已点击 '上传图文'")
                self.page.wait_for_timeout(3000)
            else:
                self.log("[!] 未找到 '上传图文' 标签，尝试继续...")
        except Exception as e:
            self.log(f"[!] 切换标签失败: {e}")

        # Step 2: Upload Image (小红书必须上传图片才能发布)
        import os
        if os.path.exists(image_path):
            try:
                self.log(f"[-] 正在上传图片: {image_path}")
                # Find the file input for image upload
                file_input = self.page.locator("input[type='file']").first
                if file_input.count() > 0:
                    file_input.set_input_files(image_path)
                    self.log("[+] 已选择图片文件")
                    # Wait for upload to complete
                    self.page.wait_for_timeout(5000)
                    self.log("[+] 图片上传完成")
                else:
                    self.log("[!] 未找到文件上传输入框，尝试点击上传区域...")
                    # Try clicking upload area
                    upload_area = self.page.locator("[class*='upload'], [class*='Upload'], .upload-wrapper, .drag-over").first
                    if upload_area.count() > 0 and upload_area.is_visible():
                        upload_area.click()
                        self.page.wait_for_timeout(1000)
                        file_input = self.page.locator("input[type='file']").first
                        if file_input.count() > 0:
                            file_input.set_input_files(image_path)
                            self.log("[+] 通过点击上传区域上传图片成功")
                            self.page.wait_for_timeout(5000)
            except Exception as e:
                self.log(f"[!] 图片上传失败: {e}")
        else:
            self.log(f"[!] 图片文件不存在: {image_path}，尝试无图发布...")
        
        self.page.wait_for_timeout(2000)

        # Step 2: Fill Title and Content
        self.log(f"正在自动填写内容: {title[:20]}...")
        title_filled = False
        content_filled = False
        
        try:
            # Title
            title_input = self.page.locator("input[placeholder*='标题'], .title-input, input[class*='title']").first
            if title_input.count() > 0 and title_input.is_visible():
                title_input.click()
                title_input.fill(title)
                title_filled = True
                self.log("[+] 已填写标题")
            
            self.page.wait_for_timeout(500)
            
            # Content - try multiple selectors
            content_selectors = [
                "div[contenteditable='true']",
                "#post-textarea",
                ".ql-editor",
                "[placeholder*='输入正文']",
                "[placeholder*='正文']",
                ".c-input_textarea",
                "textarea"
            ]
            for sel in content_selectors:
                try:
                    el = self.page.locator(sel).first
                    if el.count() > 0 and el.is_visible():
                        el.click()
                        try:
                            el.fill(content)
                        except:
                            self.page.keyboard.type(content)
                        content_filled = True
                        self.log(f"[+] 已填写正文 (selector: {sel[:30]})")
                        break
                except:
                    continue
            
            if not title_filled:
                # Fallback: use first visible input
                inputs = self.page.locator("input[type='text'], input:not([type])")
                for i in range(inputs.count()):
                    el = inputs.nth(i)
                    if el.is_visible():
                        el.click()
                        el.fill(title)
                        title_filled = True
                        self.log("[+] 已填写标题 (fallback)")
                        break
            
            if not content_filled:
                # Fallback: use contenteditable
                editables = self.page.locator("[contenteditable='true']")
                for i in range(editables.count()):
                    el = editables.nth(i)
                    if el.is_visible():
                        el.click()
                        self.page.keyboard.type(content)
                        content_filled = True
                        self.log("[+] 已填写正文 (contenteditable fallback)")
                        break
        except Exception as e:
            self.log(f"[!] 填写内容异常: {e}")
        
        self.page.wait_for_timeout(1000)

        # Step 3: Set Visibility (仅自己可见)
        if visibility == "self":
            try:
                self.log("[-] 正在设置 '仅自己可见'...")
                
                # Scroll down to make sure visibility settings are visible
                self.page.evaluate("window.scrollBy(0, 300)")
                self.page.wait_for_timeout(1000)
                
                # Try to find permission/visibility area
                # Xiaohongshu creator has "权限设置" section with options
                perm_selectors = [
                    "text=权限设置",
                    "text=谁可以看",
                    "text=可见范围",
                    "[class*='permission']",
                    "[class*='privacy']",
                    "[class*='visible']",
                ]
                
                for sel in perm_selectors:
                    try:
                        el = self.page.locator(sel).first
                        if el.count() > 0 and el.is_visible():
                            el.click()
                            self.log(f"[+] 点击了权限设置区域")
                            self.page.wait_for_timeout(1000)
                            break
                    except:
                        continue
                
                # Now look for "仅自己可见" option
                self_options = [
                    "text=仅自己可见",
                    "text=仅自己",
                    "text=私密",
                    "text=不公开",
                ]
                
                for opt in self_options:
                    try:
                        el = self.page.locator(opt).first
                        if el.count() > 0 and el.is_visible():
                            el.click()
                            self.log(f"[+] 已选择 '{opt}'")
                            self.page.wait_for_timeout(500)
                            break
                    except:
                        continue
                else:
                    self.log("[!] 未找到 '仅自己可见' 选项，请在Chrome中手动确认")
            except Exception as e:
                self.log(f"[!] 设置可见性失败: {e}")

        self.page.wait_for_timeout(500)
        self.log("[*] 自动化填写结束。")

        # Step 4: Publish
        published = False
        try:
            self.log("[-] 正在尝试发布...")
            
            # The publish button is a custom Web Component <xhs-publish-btn>
            # It has NO shadow DOM and NO light DOM children
            # "发布" button is at ~65% from left of the container
            
            # First: scroll the component into viewport
            self.page.evaluate("""(() => {
                const btn = document.querySelector('xhs-publish-btn');
                if (btn) btn.scrollIntoView({behavior: 'instant', block: 'center'});
            })()""")
            self.page.wait_for_timeout(1000)
            
            # Get position and coordinate-click
            btn_info = self.page.evaluate("""(() => {
                const btn = document.querySelector('xhs-publish-btn');
                if (!btn) return null;
                const r = btn.getBoundingClientRect();
                return {x: r.x, y: r.y, w: r.width, h: r.height};
            })()""")
            
            if btn_info and btn_info['w'] > 0:
                # Click at 65% from left (where the red "发布" button is)
                click_x = btn_info['x'] + btn_info['w'] * 0.65
                click_y = btn_info['y'] + btn_info['h'] / 2
                self.page.mouse.click(click_x, click_y)
                self.log(f"[+] 已点击发布按钮 ({click_x:.0f}, {click_y:.0f})")
                self.page.wait_for_timeout(5000)
                published = True
            else:
                # Fallback: try standard selectors
                self.log("[!] 未找到 xhs-publish-btn，尝试备用方案...")
                for sel in ["button:has-text('发布')", ".publishBtn", "[class*='publishBtn']"]:
                    try:
                        el = self.page.locator(sel).first
                        if el.count() > 0 and el.is_visible():
                            el.click(force=True)
                            self.log("[+] 已点击发布按钮 (fallback)")
                            self.page.wait_for_timeout(5000)
                            published = True
                            break
                    except:
                        continue
                
                if not published:
                    self.log("[!] 未能自动点击发布，请在Chrome中手动点击红色'发布'按钮")
        except Exception as e:
            self.log(f"[!] 发布操作失败: {e}")

        target_page = "https://creator.xiaohongshu.com/creator/home"
        status_msg = "小红书发布完成 (仅自己可见)" if published else "内容已填写，请手动确认发布"
        
        return {
            "status": "success", 
            "msg": f"{status_msg}。|||LINK:{target_page}|||"
        }

    def run_douyin(self, data):
        title = data.get("title", "")
        content = data.get("content", "")
        # Douyin Creator Platform Main Page
        publish_url = "https://creator.douyin.com/"
        
        self.log(f"[抖音] 正在跳转至创作平台首页: {publish_url}")
        try:
            self.page.goto(publish_url, timeout=60000)
            self.page.wait_for_timeout(3000)
        except Exception as e:
            self.log(f"页面加载警告: {e}。将尝试继续检测登录...")
        
        # NAVIGATION: Try to click "Publish Article" (发布文章/图文)
        # This is a specific request to support Article publishing workflow
        try:
             # Look for "发布文章" or "我要发文"
             self.log("[-] 尝试定位 '发布文章' 或 '我要发文' 入口...")
             
             # Common selectors for the "Publish" button or menu
             # Note: Douyin UI complex. We look for text mainly.
             
             # Strategy 1: "发布作品" hover menu -> "发布图文"
             publish_btn = self.page.get_by_text("发布作品").first
             if publish_btn.is_visible():
                  # Hover to show menu if needed? Or just click if it's a dropdown
                  # Douyin creator sidebar often has "发布图文"
                  pass
                  
             # Strategy 2: Direct text search (User specified "发布文章"-"我要发文")
             # Try "发布文章"
             article_btn = self.page.get_by_text("发布文章").first
             if article_btn.count() > 0 and article_btn.is_visible():
                  article_btn.click()
                  self.log("[+] 点击了 '发布文章'")
                  self.page.wait_for_timeout(2000)
             
             # Try "我要发文" (often inside the article page or a sub-menu)
             post_btn = self.page.get_by_text("我要发文").first
             if post_btn.count() > 0 and post_btn.is_visible():
                  post_btn.click()
                  self.log("[+] 点击了 '我要发文'")
                  self.page.wait_for_timeout(2000)
                  
        except Exception as e:
             self.log(f"[*] 导航至发布页尝试非致命错误: {e}")
        
        # Strict Positive Check for Login
        self.log("[-] 未登录或页面加载中，请扫码登录 (无限等待直至成功)...")
        wait_cycle = 0
        is_logged_in = False
        
        while True:
             try:
                 # Check for upload button or "Release" indicators specific to logged-in state
                 # e.g. "发布视频" button, or user avatar
                 if self.page.get_by_text("点击上传").count() > 0 or \
                    self.page.get_by_text("发布视频").count() > 0 or \
                    self.page.locator(".upload-btn").count() > 0 or \
                    self.page.locator(".creator-header").count() > 0:
                      is_logged_in = True
                      self.log("[+] 检测到手动登录成功！")
                      break
             except: pass
             
             if wait_cycle % 15 == 0:
                 self.log(f"等待抖音登录... (请扫码)")
                 self._capture_login_qr("抖音")


             try:
                 time.sleep(2)
             except KeyboardInterrupt:
                 return {"status": "failed", "msg": "任务被人为中断"}
                 
             wait_cycle += 1
             
        self.log("[+] 登录成功，发布页面已就绪。正在尝试填写内容...")
        
        # Douyin filling logic
        try:
             self.page.wait_for_timeout(3000) # Give UI a moment to settle
             
             # 1. Fill Text (Title & Content)
             # Douyin creator inputs can be split (Title + Desc) or combined (Desc only)
             is_text_filled = False
             try:
                 # Try separate Title input first (often found in Article/Video modes)
                 # "input" with placeholder "标题"
                 title_inputs = self.page.locator("input[placeholder*='标题'], .input-title, .title-input")
                 if title_inputs.count() > 0 and title_inputs.first.is_visible():
                      title_inputs.first.click()
                      title_inputs.first.fill(title)
                      self.log(f"[+] 已填写标题: {title[:10]}...")
                      is_text_filled = True
                 
                 # Fill Content/Description
                 # Often rich text editor (ProseMirror) or contenteditable div
                 editor = self.page.locator(".zone-container .editor-kit-container .ProseMirror, .input-container .editor, div[contenteditable='true'], textarea").first
                 if editor.count() > 0 and editor.is_visible():
                      editor.click()
                      self.page.wait_for_timeout(500)
                      # If title wasn't filled separately, add it to content
                      full_text = content if is_text_filled else f"{title}\n{content}"
                      self.page.keyboard.type(full_text)
                      self.log("[+] 已填写正文描述")
                      is_text_filled = True
                 
                 if not is_text_filled:
                      self.log("[!] 未能定位到输入框，尝试全局Tab键定位...")
                      # Fallback: Just press Tab a few times and type? Risky.
                      pass
             except Exception as e:
                 self.log(f"[!] 填写文字时出错: {e}")

             # 2. Save Draft (暂存) & Exit
             try:
                 self.log("[-] 正在尝试 '暂存' 草稿...")
                 
                 # Look for "暂存" button
                 # Often near the bottom
                 save_btn = self.page.locator("button:has-text('暂存'), .save-draft-btn").first
                 
                 if save_btn.count() > 0 and save_btn.is_visible():
                      save_btn.click()
                      self.log("[+] 已点击 '暂存' 按钮")
                      self.page.wait_for_timeout(3000)
                      self.log("[+] 草稿已保存")
                 else:
                      self.log("[!] 未找到 '暂存' 按钮，请确认页面状态。")
                      
             except Exception as e:
                 self.log(f"[!] 暂存操作失败: {e}")

             self.log("[+] 任务执行完毕 (已暂存)。")
             time.sleep(3)
             
        except Exception as e:
             self.log(f"填写内容流程异常: {e}")
             time.sleep(5)

        draft_url = self.page.url
        return {"status": "success", "msg": f"抖音任务结束 (已暂存) |||LINK:{draft_url}|||"}

    def run_mock(self, data):
        # Fallback for Wechat/others not yet fully implemented
        platform = data.get("platform")
        self.log(f"正在模拟发布至 {platform}...")
        time.sleep(2)
        return {"status": "success", "msg": f"已执行模拟发布: {platform}"}
