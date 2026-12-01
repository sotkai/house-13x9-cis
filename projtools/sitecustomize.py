try:
    from playwright._impl import browser_type as bt
    _o = bt.BrowserType.launch
    async def launch(self, *a, **k):
        k['executable_path'] = k.get('executable_path') or '/opt/pw-browsers/chromium'
        return await _o(self, *a, **k)
    bt.BrowserType.launch = launch
except Exception:
    pass
